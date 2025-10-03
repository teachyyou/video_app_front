import React, { useEffect, useRef } from 'react'
import Hls from 'hls.js'

export default function VideoPlayer({ src, poster, autoPlay = false }) {
    const videoRef = useRef(null)

    useEffect(() => {
        const video = videoRef.current
        if (!video || !src) return

        if (video.canPlayType('application/vnd.apple.mpegurl')) {
            video.src = src
            if (!autoPlay) video.pause()
            return
        }
        if (Hls.isSupported()) {
            const hls = new Hls({ enableWorker: true })
            hls.loadSource(src)
            hls.attachMedia(video)
            hls.on(Hls.Events.MANIFEST_PARSED, () => { if (!autoPlay) video.pause() })
            hls.on(Hls.Events.ERROR, (_e, data) => console.error('HLS error:', data))
            return () => hls.destroy()
        } else {
            video.src = src
            if (!autoPlay) video.pause()
        }
    }, [src, autoPlay])

    return <video ref={videoRef} poster={poster} controls />
}
