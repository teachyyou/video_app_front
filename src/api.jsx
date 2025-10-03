let __reqSeq = 0;

const normalize = (v) => {
    const status = v.status ?? v.Status ?? null;
    const convertedUrl = v.ConvertedUrl ?? v.convertedUrl ?? null;
    const isComplete = status === 'complete';

    return {
        id: v.id ?? v.ID,
        filename: v.filename ?? v.Filename,
        slug: v.slug ?? v.Slug,
        sizeBytes: v.sizeBytes ?? v.SizeBytes,
        durationS: (v.durationS ?? v.DurationS)?.Valid ? (v.durationS ?? v.DurationS).Int32 ?? null : null,
        status,
        convertedUrl: isComplete ? convertedUrl : null,
        thumbnailUrl: isComplete && convertedUrl
            ? convertedUrl.replace(/[^/]+$/, 'preview.png')
            : null,
    };
};

export async function listVideos({ limit = 10, offset = 0 } = {}) {
    const rid = ++__reqSeq;
    const qs = new URLSearchParams({ status: 'active', limit: String(limit), offset: String(offset) }).toString();
    const url = `/api/video?${qs}`;
    console.log(`[listVideos#${rid}] → GET ${url}`);

    let r;
    try { r = await fetch(url); } catch (e) { console.error(`[listVideos#${rid}] ✗ network:`, e); throw e; }
    if (!r.ok) { const t = await r.text().catch(()=> ''); console.error(`[listVideos#${rid}] ✗ http ${r.status}:`, t); throw new Error('Failed to fetch videos'); }

    let payload;
    try { payload = await r.json(); } catch (e) { console.error(`[listVideos#${rid}] ✗ json:`, e); throw e; }

    const arr = Array.isArray(payload?.data) ? payload.data : [];
    const totalCount = typeof payload?.totalCount === 'number' ? payload.totalCount : arr.length;
    console.log(`[listVideos#${rid}] ✓ items=${arr.length}, total=${totalCount}, limit=${limit}, offset=${offset}`);

    return { items: arr.map(normalize), totalCount };
}

export async function getVideo(id) {
    const rid = ++__reqSeq;
    const url = `/api/video/${id}`;
    console.log(`[getVideo#${rid}] → GET ${url}`);
    let r;
    try { r = await fetch(url); } catch (e) { console.error(`[getVideo#${rid}] ✗ network:`, e); throw e; }
    if (!r.ok) { const t = await r.text().catch(()=> ''); console.error(`[getVideo#${rid}] ✗ http ${r.status}:`, t); throw new Error('Failed to fetch video'); }
    const json = await r.json().catch(e => { console.error(`[getVideo#${rid}] ✗ json:`, e); throw e; });
    console.log(`[getVideo#${rid}] ✓ ok id=${id}`);
    return normalize(json);
}

export async function uploadVideo(file) {
    const rid = ++__reqSeq;
    console.log(`[uploadVideo#${rid}] → POST /api/video name="${file?.name}" size=${file?.size}`);
    const form = new FormData();
    form.append('video', file);

    let r;
    try { r = await fetch('/api/video', { method: 'POST', body: form }); } catch (e) { console.error(`[uploadVideo#${rid}] ✗ network:`, e); throw e; }
    if (!r.ok) { const t = await r.text().catch(()=> ''); console.error(`[uploadVideo#${rid}] ✗ http ${r.status}:`, t); throw new Error('Upload failed'); }
    const json = await r.json().catch(e => { console.error(`[uploadVideo#${rid}] ✗ json:`, e); throw e; });
    const nv = normalize(json);
    console.log(`[uploadVideo#${rid}] ✓ ok: id=${nv.id} status=${nv.status}`);
    return nv;
}

export async function deleteVideo(id) {
    const rid = ++__reqSeq;
    const url = `/api/video/${id}`;
    console.log(`[deleteVideo#${rid}] → DELETE ${url}`);
    let r;
    try { r = await fetch(url, { method: 'DELETE' }); } catch (e) { console.error(`[deleteVideo#${rid}] ✗ network:`, e); throw e; }
    if (!r.ok) { const t = await r.text().catch(()=> ''); console.error(`[deleteVideo#${rid}] ✗ http ${r.status}:`, t); throw new Error(t || 'Delete failed'); }
    console.log(`[deleteVideo#${rid}] ✓ ok id=${id}`);
    return true;
}

export async function updateVideoTitle(id, filename) {
    const rid = ++__reqSeq;
    const url = `/api/video/${id}`;
    const body = JSON.stringify({ filename });

    console.log(`[updateVideoTitle#${rid}] → PATCH ${url} "${filename}"`);
    let r;
    try { r = await fetch(url, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body }); }
    catch (e) { console.error(`[updateVideoTitle#${rid}] ✗ network:`, e); throw e; }

    if (!r.ok) {
        const t = await r.text().catch(()=> '');
        console.error(`[updateVideoTitle#${rid}] ✗ http ${r.status}:`, t);
        throw new Error(t || 'Rename failed');
    }

    const json = await r.json().catch(e => { console.error(`[updateVideoTitle#${rid}] ✗ json:`, e); throw e; });
    const nv = normalize(json);
    console.log(`[updateVideoTitle#${rid}] ✓ ok id=${nv.id}`);
    return nv;
}