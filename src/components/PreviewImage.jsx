import React from 'react'

export default React.memo(function PreviewImage({ src, alt }) {
    return (
        <img
            loading="lazy"
            decoding="async"
            src={src}
            alt={alt}
            data-loaded="0"
            onLoad={(e)=>{ e.currentTarget.dataset.loaded = '1' }}
            onError={(e)=>{ e.currentTarget.style.visibility = 'hidden' }}
        />
    )
}, (prev, next) => prev.src === next.src)
