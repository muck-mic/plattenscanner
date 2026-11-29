import { useEffect, useMemo, useState } from 'react'
import { DiscogsError, detailUrl, getMasterVersions, getRelease, splitTitle, type ReleaseDetail, type SearchResult } from '../lib/discogs'
import { matchLabel, type MatrixMatch } from '../lib/matrix'
import type { Settings, UpdateSettings } from '../lib/settings'
import CandidateList from './CandidateList'
import SavePanel from './SavePanel'
import NavBar from './NavBar'

type Load<T> = { state: 'loading' } | { state: 'ok'; data: T } | { state: 'error'; message: string }

const errorText = (err: unknown) => (err instanceof DiscogsError ? err.message : 'Unbekannter Fehler')

interface ReleaseProps {
  settings: Settings
  update: UpdateSettings
  id: number
  match?: MatrixMatch
  backLabel: string
  onBack: () => void
  onOpenVersions: (masterId: number, artist: string, title: string) => void
}

export function ReleaseView({ settings, update, id, match, backLabel, onBack, onOpenVersions }: ReleaseProps) {
  const token = settings.discogsToken
  const [load, setLoad] = useState<Load<ReleaseDetail>>({ state: 'loading' })

  useEffect(() => {
    let cancelled = false
    getRelease(token, id).then(
      (data) => !cancelled && setLoad({ state: 'ok', data }),
      (err) => !cancelled && setLoad({ state: 'error', message: errorText(err) }),
    )
    return () => {
      cancelled = true
    }
  }, [token, id])

  return (
    <div className="screen deep">
      <NavBar title="Pressung" backLabel={backLabel} onBack={onBack} />
      {load.state === 'loading' && <p className="muted" role="status">Lade Pressung …</p>}
      {load.state === 'error' && <p className="error" role="alert">{load.message}</p>}
      {load.state === 'ok' && (
        <>
          <ReleaseBody r={load.data} match={match} />
          <SavePanel settings={settings} update={update} release={load.data} match={match} />
          <ReleaseLinks r={load.data} onOpenVersions={onOpenVersions} />
        </>
      )}
    </div>
  )
}

function ReleaseBody({ r, match }: { r: ReleaseDetail; match?: MatrixMatch }) {
  const image = r.images?.find((i) => i.type === 'primary') ?? r.images?.[0]
  const artist = r.artists_sort ?? ''
  const matched = new Set(match?.best.map((b) => b.discogs))
  const badge = match && matchLabel(match.score)
  const matrix = (r.identifiers ?? []).filter((i) => i.type === 'Matrix / Runout')
  const other = (r.identifiers ?? []).filter((i) => i.type !== 'Matrix / Runout')
  const facts: [string, string | undefined][] = [
    ['Label', r.labels?.map((l) => `${l.name} – ${l.catno}`).join('\n')],
    ['Land', r.country],
    ['Erschienen', r.released && r.released !== '0' ? r.released.replace(/-00/g, '') : r.year ? String(r.year) : undefined],
    [
      'Format',
      r.formats
        ?.map((f) => [f.qty && f.qty !== '1' ? `${f.qty} ×` : '', f.name, ...(f.descriptions ?? []), f.text].filter(Boolean).join(', '))
        .join('\n'),
    ],
  ]

  return (
    <>
      {image && <img className="cover" src={image.uri} alt="" />}
      <div>
        <h2 className="title small">{r.title}</h2>
        {artist && <p className="result-artist">{artist}</p>}
      </div>
      {badge && <p className={`badge ${badge.tone}`}>{badge.text}</p>}

      <dl className="facts">
        {facts.filter(([, v]) => v).map(([k, v]) => (
          <div key={k} style={{ display: 'contents' }}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      <h2 className="group-label">Matrix / Auslaufrille</h2>
      {matrix.length ? (
        <ul className="ident-list">
          {matrix.map((i, n) => (
            <li key={n} className={matched.has(i.value) ? 'hit' : undefined}>
              <span className="mono">{i.value}</span>
              {i.description && <span className="hint">{i.description}</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">Für diese Pressung ist bei Discogs keine Matrix eingetragen.</p>
      )}
      {match?.best.length ? (
        <p className="hint">
          Gelesen: {match.best.map((b) => b.read).join(' · ')}
        </p>
      ) : null}

      {other.length > 0 && (
        <>
          <h2 className="group-label">Weitere Kennungen</h2>
          <ul className="ident-list">
            {other.map((i, n) => (
              <li key={n}>
                <span><span className="muted">{i.type}{i.description ? ` (${i.description})` : ''}:</span> <span className="mono">{i.value}</span></span>
              </li>
            ))}
          </ul>
        </>
      )}

      {r.notes && (
        <details className="notes">
          <summary>Anmerkungen bei Discogs</summary>
          <p>{r.notes}</p>
        </details>
      )}

    </>
  )
}

function ReleaseLinks({ r, onOpenVersions }: { r: ReleaseDetail; onOpenVersions: ReleaseProps['onOpenVersions'] }) {
  const artist = r.artists_sort ?? ''
  return (
    <>
      <div className="stack-8">
        {r.master_id ? (
          <button className="btn ghost" onClick={() => onOpenVersions(r.master_id!, artist, r.title)}>Alle Vinyl-Pressungen dieses Albums</button>
        ) : null}
        <a className="btn ghost" href={detailUrl(r)} target="_blank" rel="noreferrer">Auf Discogs öffnen</a>
      </div>
    </>
  )
}

interface VersionsProps {
  settings: Settings
  update: UpdateSettings
  masterId: number
  artist: string
  title: string
  visible: boolean
  onBack: () => void
  onOpen: (id: number, match?: MatrixMatch) => void
}

export function VersionsView({ settings, update, masterId, artist, title, visible, onBack, onOpen }: VersionsProps) {
  const [load, setLoad] = useState<Load<{ total: number; results: SearchResult[] }>>({ state: 'loading' })
  const [country, setCountry] = useState('')
  const token = settings.discogsToken

  useEffect(() => {
    let cancelled = false
    getMasterVersions(token, masterId, artist).then(
      (data) => !cancelled && setLoad({ state: 'ok', data }),
      (err) => !cancelled && setLoad({ state: 'error', message: errorText(err) }),
    )
    return () => {
      cancelled = true
    }
  }, [token, masterId, artist])

  const all = useMemo(() => (load.state === 'ok' ? load.data.results : []), [load])
  const countries = useMemo(() => {
    const count = new Map<string, number>()
    for (const v of all) if (v.country) count.set(v.country, (count.get(v.country) ?? 0) + 1)
    return [...count.entries()].sort((a, b) => b[1] - a[1])
  }, [all])
  const shown = country ? all.filter((v) => v.country === country) : all

  return (
    <div className="screen deep">
      <NavBar title="Alle Pressungen" backLabel="Pressung" onBack={onBack} />
      <div>
        <h2 className="title small">{splitTitle(title).album}</h2>
        {artist && <p className="result-artist">{artist}</p>}
      </div>
      {load.state === 'loading' && <p className="muted" role="status">Lade Pressungen …</p>}
      {load.state === 'error' && <p className="error" role="alert">{load.message}</p>}
      {load.state === 'ok' && (
        <>
          <div className="group">
            <label className="row">
              <span>Land</span>
              <select className="row-select" value={country} onChange={(e) => setCountry(e.target.value)}>
                <option value="">Alle Länder</option>
                {countries.map(([c, n]) => <option key={c} value={c}>{c} ({n})</option>)}
              </select>
            </label>
          </div>
          <p className="hint">
            {shown.length} von {load.data.total} Vinyl-Pressungen{all.length < load.data.total ? ` (die ersten ${all.length} geladen)` : ''}
          </p>
          {/* key: a new country filter starts a fresh matrix comparison */}
          <CandidateList key={country} settings={settings} update={update} candidates={shown} visible={visible} onOpen={onOpen} />
        </>
      )}
    </div>
  )
}
