import { useEffect, useRef } from 'react'

export default function VantaDesign() {
  const containerRef = useRef(null)

  useEffect(() => {
    let effect = null
    let cancelled = false

    const initVanta = () => {
      if (cancelled || !containerRef.current || !window.VANTA?.CLOUDS) {
        return false
      }
      effect = window.VANTA.CLOUDS({
        el: containerRef.current,
        mouseControls: true,
        touchControls: true,
        gyroControls: false,
        minHeight: 200.0,
        minWidth: 200.0,
        cloudShadowColor: 0x486c8c,
      })
      return true
    }

    if (!initVanta()) {
      const retryId = setInterval(() => {
        if (initVanta()) {
          clearInterval(retryId)
        }
      }, 150)

      return () => {
        cancelled = true
        clearInterval(retryId)
        if (effect?.destroy) {
          effect.destroy()
        }
      }
    }

    return () => {
      cancelled = true
      if (effect?.destroy) {
        effect.destroy()
      }
    }
  }, [])

  return <div ref={containerRef} className="vanta-bg" aria-hidden="true" />
}
