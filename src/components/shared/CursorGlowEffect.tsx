'use client'

import { useEffect, useState, useRef } from 'react'

export function CursorGlowEffect() {
  const [position, setPosition] = useState({ x: -1000, y: -1000 })
  const containerRef = useRef<HTMLDivElement>(null)
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => {
    setIsMounted(true)
    
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect()
      setPosition({ x: rect.width / 2, y: rect.height / 2 })
    }

    const handleMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      setPosition({ 
        x: e.clientX - rect.left, 
        y: e.clientY - rect.top 
      })
    }

    const handleTouchMove = (e: TouchEvent) => {
      if (!containerRef.current || e.touches.length === 0) return
      const rect = containerRef.current.getBoundingClientRect()
      setPosition({ 
        x: e.touches[0].clientX - rect.left, 
        y: e.touches[0].clientY - rect.top 
      })
    }
    
    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('touchmove', handleTouchMove)
    
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('touchmove', handleTouchMove)
    }
  }, [])

  if (!isMounted) return null

  return (
    <div 
      ref={containerRef}
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      <div 
        className="absolute pointer-events-none"
        style={{
          width: '1600px',
          height: '1600px',
          left: '-800px',
          top: '-800px',
          transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
          willChange: 'transform'
        }}
      >
        <div className="w-full h-full rounded-full bg-indigo-500/15 blur-[120px] animate-pulse-glow" />
      </div>
    </div>
  )
}
