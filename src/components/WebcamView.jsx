import React, { useRef, useEffect, useCallback, useImperativeHandle, forwardRef } from 'react'
import Webcam from 'react-webcam'
import * as faceapi from 'face-api.js'
import { getAllEmployees, getTodayRecord } from '../db/indexeddb'

const VIDEO_CONSTRAINTS = { width: 640, height: 480, facingMode: 'user' }
const NO_FACE_THRESHOLD = 5

/**
 * Recognizes a face and hands the match back to the parent. The parent decides
 * what to do (login, logout, start break, end break) based on the record state.
 * This component never writes to the server.
 */
const WebcamView = forwardRef(function WebcamView(
  { onMatch, onUnknown, onNoFace, active },
  ref
) {
  const webcamRef     = useRef(null)
  const intervalRef   = useRef(null)
  const processingRef = useRef(false)
  const noFaceCount   = useRef(0)
  const currentEmpRef = useRef(null)

  useImperativeHandle(ref, () => ({
    captureSnapshot: () => {
      if (!webcamRef.current) return null
      return webcamRef.current.getScreenshot()
    }
  }))

  const capture = useCallback(async () => {
    if (processingRef.current) return
    if (!webcamRef.current) return
    const screenshot = webcamRef.current.getScreenshot()
    if (!screenshot) return
    processingRef.current = true
    try {
      const img = await faceapi.fetchImage(screenshot)
      const detection = await faceapi
        .detectSingleFace(img, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 }))
        .withFaceLandmarks()
        .withFaceDescriptor()
      if (!detection) {
        noFaceCount.current += 1
        if (noFaceCount.current >= NO_FACE_THRESHOLD && currentEmpRef.current !== null) {
          onNoFace?.({ autoCheckout: true, employeeId: currentEmpRef.current })
          currentEmpRef.current = null
          noFaceCount.current = 0
        } else {
          onNoFace?.({ autoCheckout: false })
        }
        return
      }
      noFaceCount.current = 0
      const employees = await getAllEmployees()
      if (employees.length === 0) { onUnknown?.(); return }
      const labeledDescriptors = employees.map(
        (emp) => new faceapi.LabeledFaceDescriptors(String(emp.id), [new Float32Array(emp.encoding)])
      )
      const matcher   = new faceapi.FaceMatcher(labeledDescriptors, 0.5)
      const bestMatch = matcher.findBestMatch(detection.descriptor)
      if (bestMatch.label === 'unknown') { onUnknown?.(); return }
      const empId    = parseInt(bestMatch.label)
      const employee = employees.find((e) => e.id === empId)
      if (!employee) return
      currentEmpRef.current = empId

      // Look up today's record so the parent can decide what to do.
      // (IndexedDB has the local cache; parent may refetch from server.)
      const existing = await getTodayRecord(empId)
      onMatch?.({ employee, record: existing || null, alreadyIn: !!existing })
    } catch (err) {
      console.error('Frame processing error:', err)
    } finally {
      processingRef.current = false
    }
  }, [onMatch, onUnknown, onNoFace])

  useEffect(() => {
    if (!active) {
      clearInterval(intervalRef.current)
      return
    }
    const startDelay = setTimeout(() => {
      intervalRef.current = setInterval(capture, 3000)
    }, 2000)
    return () => {
      clearTimeout(startDelay)
      clearInterval(intervalRef.current)
    }
  }, [active, capture])

  if (!active) return null

  return (
    <div style={{position:'relative',overflow:'hidden',background:'#000',aspectRatio:'4/3'}}>
      <Webcam
        ref={webcamRef}
        audio={false}
        screenshotFormat="image/jpeg"
        videoConstraints={VIDEO_CONSTRAINTS}
        style={{width:'100%',height:'100%',objectFit:'cover',display:'block'}}
        mirrored
      />
      {/* Scan line */}
      <div style={{position:'absolute',inset:0,pointerEvents:'none',overflow:'hidden'}}>
        <div className="scan-line" style={{
          position:'absolute',left:0,right:0,height:'2px',
          background:'linear-gradient(90deg, transparent, rgba(0,212,255,0.6), transparent)',
          boxShadow:'0 0 8px rgba(0,212,255,0.4)',
        }}/>
      </div>
      {/* Corner brackets */}
      <div style={{position:'absolute',inset:0,pointerEvents:'none'}}>
        <div style={{position:'absolute',top:'16px',left:'16px',width:'28px',height:'28px',borderTop:'2px solid var(--c-accent)',borderLeft:'2px solid var(--c-accent)'}}/>
        <div style={{position:'absolute',top:'16px',right:'16px',width:'28px',height:'28px',borderTop:'2px solid var(--c-accent)',borderRight:'2px solid var(--c-accent)'}}/>
        <div style={{position:'absolute',bottom:'16px',left:'16px',width:'28px',height:'28px',borderBottom:'2px solid var(--c-accent)',borderLeft:'2px solid var(--c-accent)'}}/>
        <div style={{position:'absolute',bottom:'16px',right:'16px',width:'28px',height:'28px',borderBottom:'2px solid var(--c-accent)',borderRight:'2px solid var(--c-accent)'}}/>
      </div>
      {/* Center reticle */}
      <div style={{
        position:'absolute',top:'50%',left:'50%',
        transform:'translate(-50%,-50%)',
        width:'80px',height:'80px',
        border:'1px solid rgba(0,212,255,0.2)',
        borderRadius:'50%',pointerEvents:'none',
      }}/>
      {/* Vignette */}
      <div style={{
        position:'absolute',inset:0,
        background:'radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,0.5) 100%)',
        pointerEvents:'none',
      }}/>
    </div>
  )
})

export default WebcamView