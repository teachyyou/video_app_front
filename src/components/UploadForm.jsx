import React, { useRef, useState } from 'react'
import { uploadVideo } from '../api.jsx'

export default function UploadForm({ onUploaded }) {
    const inputRef = useRef(null)
    const [file, setFile] = useState(null)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState(null)

    const pickFile = () => inputRef.current?.click()
    const onPick = (e) => {
        const f = e.target.files && e.target.files[0] ? e.target.files[0] : null
        setFile(f); setError(null)
    }

    const doUpload = async () => {
        if (!file || loading) return
        setLoading(true); setError(null)
        try {
            const newVideo = await uploadVideo(file)
            setFile(null)
            if (inputRef.current) inputRef.current.value = ''
            await onUploaded?.()
        } catch (err) {
            setError(err?.message ?? 'Upload failed')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="upload-row" style={{ marginBottom: 6 }}>
            <input
                ref={inputRef}
                type="file"
                accept="video/*"
                multiple={false}
                style={{ display: 'none' }}
                onChange={onPick}
            />
            <button type="button" className="btn" onClick={pickFile} disabled={loading}>
                Выбрать файл
            </button>
            <button type="button" className="btn" onClick={doUpload} disabled={!file || loading}>
                {loading ? 'Загружаю…' : 'Загрузить'}
            </button>
            <div className="item-meta" style={{ marginLeft: 8, maxWidth: 360, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                {file ? file.name : 'Файл не выбран'}
            </div>
            {error && <span style={{ color: '#ff6b6b', marginLeft: 8 }}>{error}</span>}
        </div>
    )
}
