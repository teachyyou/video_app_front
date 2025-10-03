import React, { useCallback, useEffect, useRef, useState } from 'react'
import UploadForm from './components/UploadForm.jsx'
import VideoPlayer from './components/VideoPlayer.jsx'
import Item from './components/Item.jsx'
import { listVideos, getVideo, deleteVideo } from './api.jsx'

export default function App() {
    const pageSize = 10
    const [currentPage, setCurrentPage] = useState(1)
    const [videos, setVideos] = useState([])
    const [total, setTotal] = useState(0)

    const [activeId, setActiveId] = useState(null)
    const activeIdRef = useRef(null); useEffect(()=>{ activeIdRef.current = activeId }, [activeId])

    const [active, setActive] = useState(null)
    const [loadingList, setLoadingList] = useState(true)
    const [loadingDetail, setLoadingDetail] = useState(false)
    const [error, setError] = useState(null)
    const reqSeqRef = useRef(0)

    const fetchPage = useCallback(async (pageNum) => {
        const safePage = Math.max(1, Number(pageNum) || 1)
        const offset = (safePage - 1) * pageSize
        const mySeq = ++reqSeqRef.current
        setLoadingList(true); setError(null)
        try {
            const { items, totalCount } = await listVideos({ limit: pageSize, offset })
            if (reqSeqRef.current !== mySeq) return
            setVideos(items)
            setTotal(totalCount)
            setCurrentPage(safePage)
            const currActive = activeIdRef.current
            if ((!currActive || !items.some(v => v.id === currActive)) && items.length) {
                setActiveId(items[0].id)
            }
        } catch (e) {
            if (reqSeqRef.current !== mySeq) return
            setError(e.message || 'Не удалось загрузить список видео')
        } finally {
            if (reqSeqRef.current === mySeq) setLoadingList(false)
        }
    }, [])

    useEffect(() => { fetchPage(1) }, [fetchPage])

    useEffect(() => {
        const run = async () => {
            if (!activeId) { setActive(null); return }
            setLoadingDetail(true); setError(null)
            try { setActive(await getVideo(activeId)) }
            catch (e) { setError(e.message || 'Не удалось загрузить видео'); setActive(null) }
            finally { setLoadingDetail(false) }
        }
        run()
    }, [activeId])

    // === ПУЛЛИНГ НЕГОТОВЫХ ВИДЕО РАЗ В 10 СЕК ===
    useEffect(() => {
        // список id со статусом != complete на текущей странице
        const pendingIds = videos.filter(v => (v.status === 'processing' || v.status === 'uploaded')).map(v => v.id);
        if (pendingIds.length === 0) return; // на странице все готовы — ничего не делаем

        let aborted = false;
        const intervalMs = 10000; // 10 сек
        const maxPerTick = 5;     // ограничим количество запросов за тик, чтобы не долбить бэк

        const tick = async () => {
            if (aborted) return;

            // берём первые N неготовых на этот тик
            const batch = pendingIds.slice(0, maxPerTick);

            try {
                const results = await Promise.allSettled(batch.map(id => getVideo(id)));
                if (aborted) return;

                // точечно обновляем только те, кто стал complete
                const updates = new Map();
                for (const res of results) {
                    if (res.status === 'fulfilled' && res.value?.id) {
                        const ns = (res.value.status || '').toLowerCase()
                        if (ns === 'complete' || ns === 'interrupted') {
                            updates.set(res.value.id, res.value)
                        }
                    }
                }
                if (updates.size === 0) return

                setVideos(prev => {
                    let changed = false
                    const next = prev.map(v => {
                        const u = updates.get(v.id)
                        if (!u) return v

                        const prevStatus = (v.status || '').toLowerCase()
                        const newStatus  = (u.status || '').toLowerCase()

                        // для complete подтянем ссылки/метаданные; для interrupted — только статус
                        const newConverted = newStatus === 'complete' ? (u.convertedUrl ?? v.convertedUrl) : v.convertedUrl
                        const newThumb     = newStatus === 'complete' ? (u.thumbnailUrl ?? v.thumbnailUrl) : v.thumbnailUrl
                        const newDuration  = u.durationS ?? v.durationS
                        const newSize      = u.sizeBytes ?? v.sizeBytes
                        const newName      = u.filename ?? v.filename

                        const hasChange =
                            newStatus && newStatus !== prevStatus ||
                            newConverted !== v.convertedUrl ||
                            newThumb !== v.thumbnailUrl ||
                            newDuration !== v.durationS ||
                            newSize !== v.sizeBytes ||
                            newName !== v.filename

                        if (!hasChange) return v

                        changed = true
                        return {
                            ...v,
                            status: newStatus || v.status,
                            convertedUrl: newConverted,
                            thumbnailUrl: newThumb,
                            durationS: newDuration,
                            sizeBytes: newSize,
                            filename: newName,
                        }
                    })
                    return changed ? next : prev
                })
            } catch (e) {
                // тихо глотаем — через 10 сек попробуем ещё раз
                console.warn('[poll] error:', e);
            }
        };

        // моментально сделаем один тик, чтобы не ждать 10 сек после открытия
        tick();
        const id = setInterval(tick, intervalMs);

        // очистка на смену страницы/перерендер/размонтирование
        return () => { aborted = true; clearInterval(id); };
    }, [videos]); // зависим от текущей страницы (массива videos)



    const handleSelect = useCallback((id) => setActiveId(id), [])

    const handleRenamed = useCallback((updated) => {
        setVideos(prev => prev.map(x => x.id === updated.id ? { ...x, filename: updated.filename } : x));
        // если открыто в плеере — обновим заголовок
        setActive(a => a && a.id === updated.id ? { ...a, filename: updated.filename } : a);
    }, []);

    // ←← ВАЖНО: prepend нового видео без рефетча
    const handleUploaded = useCallback(async () => {
        setCurrentPage(1);        // визуально на 1-ю
        await fetchPage(1);       // запрос /api/video?limit=10&offset=0
    }, [fetchPage]);

    const [confirmOpen, setConfirmOpen] = useState(false)
    const [toDelete, setToDelete] = useState(null)
    const askDelete = useCallback((v) => { setToDelete(v); setConfirmOpen(true) }, [])
    const confirmDelete = useCallback(async () => {
        if (!toDelete) return
        try {
            await deleteVideo(toDelete.id)
            setConfirmOpen(false)
            if (activeIdRef.current === toDelete.id) { setActiveId(null); setActive(null) }
            await fetchPage(currentPage)
        } catch (e) {
            alert(e.message || 'Не удалось архивировать видео')
        } finally {
            setToDelete(null)
        }
    }, [toDelete, currentPage, fetchPage])

    const totalPages = Math.max(1, Math.ceil(total / pageSize))
    const canPrev = currentPage > 1
    const canNext = currentPage < totalPages
    const gotoPrev = () => { if (canPrev) fetchPage(currentPage - 1) }
    const gotoNext = () => { if (canNext) fetchPage(currentPage + 1) }

    const poster = active?.thumbnailUrl || null
    const hlsUrl = active?.convertedUrl || ''

    return (
        <div className="app-grid">
            <div className="card left-pane">
                <div className="left-header">
                    <h2>Видео</h2>
                    <span className="count-pill">{total}</span>
                </div>

                <UploadForm onUploaded={handleUploaded} />

                {loadingList && <p className="item-meta" style={{marginTop:6}}>Загружаю список…</p>}
                {error && <p style={{ color: '#ff6b6b' }}>{error}</p>}

                <div className="scroller" style={{ marginTop: 8 }}>
                    {videos.map(v => (
                        <Item
                            key={v.id}
                            v={v}
                            isActive={v.id === activeId}
                            onSelect={handleSelect}
                            onArchive={(val)=>{ setToDelete(val); setConfirmOpen(true) }}
                            onRenamed={handleRenamed}
                        />
                    ))}
                    {!videos.length && !loadingList && <p className="item-meta">Нет видео</p>}
                </div>

                <div className="pagination">
                    <div className="item-meta">
                        Стр. {total ? currentPage : 0} из {totalPages} • всего {total}
                    </div>
                    <div className="pager">
                        <button className="btn" disabled={!canPrev} onClick={gotoPrev}>Назад</button>
                        <button className="btn" disabled={!canNext} onClick={gotoNext}>Вперёд</button>
                    </div>
                </div>
            </div>

            <div className="card right-pane">
                <div className="right-header">
                    <h2>{active ? (active.filename || active.id) : 'Плеер'}</h2>
                    {loadingDetail && <span className="item-meta">Готовлю плеер…</span>}
                </div>

                <div className="player-wrap">
                    {hlsUrl ? (
                        <VideoPlayer src={hlsUrl} poster={poster} autoPlay={false} />
                    ) : (
                        <div className="placeholder">Выберите видео слева</div>
                    )}
                </div>
            </div>

            {confirmOpen && (
                <div className="modal-backdrop" onClick={() => setConfirmOpen(false)}>
                    <div className="modal" onClick={(e)=>e.stopPropagation()}>
                        <h3 style={{margin:0}}>Архивация видео</h3>
                        <p className="item-meta" style={{margin:0}}>Вы действительно хотите архивировать данное видео?</p>
                        <div className="modal-actions">
                            <button className="btn-outline" onClick={() => setConfirmOpen(false)}>Отмена</button>
                            <button className="btn-danger" onClick={confirmDelete}>Архивировать</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
