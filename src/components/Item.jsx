import React, { useCallback, useState } from 'react'
import PreviewImage from './PreviewImage.jsx'
import { updateVideoTitle } from '../api.jsx'

// helpers
const getExt = (name = '') => {
    // последняя точка + символы, без / и \
    const m = name.match(/\.[^./\\]+$/);
    return m ? m[0] : '';
};
const getBase = (name = '') => name.replace(/\.[^./\\]+$/, '');


export default function Item({ v, isActive, onSelect, onArchive, onRenamed }) {
    const status = (v.status || '').toLowerCase()
    const isComplete = status === 'complete'
    const isInterrupted = status === 'interrupted'
    const disabledCard = !isComplete

    // текущие имя и расширение
    const ext = getExt(v.filename || '')
    const base = getBase(v.filename || '')

    const [editing, setEditing] = useState(false)
    const [name, setName] = useState(base)
    const [saving, setSaving] = useState(false)
    const [err, setErr] = useState(null)

    const handleClick = useCallback(() => {
        if (!disabledCard) onSelect(v.id)
    }, [disabledCard, onSelect, v.id])

    const handleKeyDown = useCallback((e) => {
        if (disabledCard) return
        if (e.key === 'Enter') {
            e.preventDefault()
            onSelect(v.id)
        }
    }, [disabledCard, onSelect, v.id])

    const handleArchive = useCallback((e) => {
        e.stopPropagation()
        onArchive(v)
    }, [onArchive, v])

    const startEdit = useCallback((e) => {
        e.stopPropagation()
        setErr(null)
        setName(getBase(v.filename || ''))
        setEditing(true)
    }, [v.filename])

    const cancelEdit = useCallback((e) => {
        e?.stopPropagation()
        setErr(null)
        setEditing(false)
        setName(getBase(v.filename || ''))
    }, [v.filename])

    const submitEdit = useCallback(async (e) => {
        e?.stopPropagation()
        if (saving) return
        const filename = (name ?? '').trim()
        if (!filename) { setErr('Название не может быть пустым'); return }


        try {
            setSaving(true); setErr(null)
            const updated = await updateVideoTitle(v.id, filename)
            onRenamed?.(updated)
            setEditing(false)
        } catch (e) {
            setErr(e.message || 'Не удалось переименовать')
        } finally {
            setSaving(false)
        }
    }, [name, ext, saving, v.id, onRenamed])

    const formatHMS = (sec) => {
        if (sec == null || isNaN(sec)) return '00:00:00';
        const s = Math.max(0, Math.floor(sec));
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const ss = s % 60;
        const pad = (n) => String(n).padStart(2, '0');
        return `${pad(h)}:${pad(m)}:${pad(ss)}`;
    };

    const isBlank = name.trim().length === 0;

    const onInputKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            if (!isBlank) submitEdit(e);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            cancelEdit(e);
        }
    };


    return (
        <div
            className={`item ${isActive ? 'active' : ''} ${disabledCard ? 'disabled' : ''}`}
            onClick={handleClick}
            onKeyDown={handleKeyDown}
            role={disabledCard ? undefined : 'button'}
            tabIndex={disabledCard ? -1 : 0}
            title={v.filename}
            aria-disabled={disabledCard}
        >
            <div className="item-left">
                <div className="thumb">
                    {isComplete && v.thumbnailUrl && (
                        <PreviewImage src={v.thumbnailUrl} alt={v.filename} />
                    )}
                    {!isComplete && !isInterrupted && (
                        <div className="thumb-pending">
                            <svg viewBox="0 0 24 24" className="spinner" aria-hidden="true">
                                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" fill="none" opacity=".25"/>
                                <path d="M21 12a9 9 0 0 1-9 9" stroke="currentColor" strokeWidth="2" fill="none" />
                            </svg>
                        </div>
                    )}
                    {isInterrupted && (
                        <div className="thumb-interrupted" title="Обработка прервана">
                            <svg viewBox="0 0 24 24" className="bang" aria-hidden="true">
                                <circle cx="12" cy="12" r="10" fill="currentColor" opacity=".15"/>
                                <path d="M12 7v7" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                                <circle cx="12" cy="17" r="1.5" fill="currentColor"/>
                            </svg>
                        </div>
                    )}
                </div>

                <div style={{ display:'grid', gap:4, minWidth:0 }}>
                    <div className="item-title" style={{ display:'flex', alignItems:'center', gap:8 }}>
                        {!editing ? (
                            <>
                <span style={{ overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                  {getBase(v.filename || '') || v.id}
                </span>
                                {!isComplete && !isInterrupted && (
                                    <span className="badge-processing">Видео на обработке</span>
                                )}
                                {isInterrupted && (
                                    <span className="badge-interrupted">Обработка прервана</span>
                                )}
                            </>
                        ) : (
                            <div style={{ display:'flex', gap:8, width:'100%', alignItems:'center' }} onClick={(e)=>e.stopPropagation()}>
                                <input
                                    autoFocus
                                    value={name}
                                    onChange={(e)=>setName(e.target.value)}
                                    onKeyDown={onInputKeyDown}
                                    style={{ flex:1, background:'transparent', color:'var(--text)', border:'1px solid var(--border)', borderRadius:8, padding:'6px 8px' }}
                                    placeholder="Введите название"
                                />
                                <button className="icon-btn" onClick={submitEdit} disabled={saving || isBlank} title="Сохранить">
                                    <svg viewBox="0 0 24 24" className="icon" aria-hidden="true"><path d="M20 7 9 18l-5-5" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>
                                </button>
                                <button className="icon-btn" onClick={cancelEdit} disabled={saving} title="Отмена">
                                    <svg viewBox="0 0 24 24" className="icon" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"/></svg>
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="item-meta">
                        {formatHMS(v.durationS)} • {(v.sizeBytes/1024/1024).toFixed(1)} MB
                        {err && <span style={{ color:'#ff7b7b', marginLeft:8 }}>{err}</span>}
                    </div>
                </div>
            </div>

            <div className="item-actions" onClick={(e)=>e.stopPropagation()}>
                <button className="icon-btn" onClick={startEdit} title="Переименовать" disabled={saving}>
                    <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
                        <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25z" fill="currentColor"/>
                        <path
                            d="M20.71 7.04a1.003 1.003 0 0 0 0-1.42l-2.34-2.34a1.003 1.003 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.84-1.82z"
                            fill="currentColor"/>
                    </svg>
                </button>

                {(isComplete || isInterrupted) && (
                    <button className="trash-btn" onClick={handleArchive} title="Архивировать" disabled={saving}>
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                            <path
                                d="M9 3h6a1 1 0 0 1 1 1v1h4v2h-1v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7H4V5h4V4a1 1 0 0 1 1-1Zm1 2h4V5h-4ZM7 7v12h10V7H7Zm3 3h2v8h-2v-8Zm4 0h2v8h-2v-8Z"/>
                        </svg>
                    </button>
                )}
            </div>
        </div>
    )
}
