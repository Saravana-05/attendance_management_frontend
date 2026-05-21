import { useState, useEffect } from 'react'
import * as faceapi from 'face-api.js'

const MODEL_URL = '/models'

export function useFaceApi() {
  const [loaded, setLoaded] = useState(false)
  const [error, setError]   = useState(null)
  const [progress, setProgress] = useState('Initialising…')

  useEffect(() => {
    let cancelled = false

    async function loadModels() {
      try {
        setProgress('Loading face detector…')
        await faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL)

        if (cancelled) return
        setProgress('Loading landmark model…')
        await faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL)

        if (cancelled) return
        setProgress('Loading recognition model…')
        await faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)

        if (!cancelled) {
          setProgress('Ready')
          setLoaded(true)
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to load face-api models:', err)
          setError(
            'Could not load AI models. Make sure the model files are in /public/models/ — see README.md for instructions.'
          )
        }
      }
    }

    loadModels()
    return () => { cancelled = true }
  }, [])

  return { loaded, error, progress }
}