import { useState } from 'react'
import { MapContainer, TileLayer, Marker, Tooltip } from 'react-leaflet'
import MarkerClusterGroup from 'react-leaflet-cluster'
import L from 'leaflet'
import type { ConnectionRequest, ConnectionType, RequestStatus } from '../../types'

// ── Colour / label maps ────────────────────────────────────────────────────────

const STATUS_COLOR: Record<RequestStatus, string> = {
    PENDING: '#f59e0b',
    APPROVED: '#10b981',
    REJECTED: '#f43f5e',
}
const STATUS_LABEL: Record<RequestStatus, string> = {
    PENDING: 'Pending',
    APPROVED: 'Approved',
    REJECTED: 'Rejected',
}

const TYPE_COLOR: Record<ConnectionType, string> = {
    EV_CHARGER: '#3b82f6',
    RESIDENTIAL: '#a855f7',
    SOLAR: '#eab308',
}
const TYPE_LABEL: Record<ConnectionType, string> = {
    EV_CHARGER: 'EV Charger',
    RESIDENTIAL: 'Residential',
    SOLAR: 'Solar',
}

const ALL_STATUSES: RequestStatus[] = ['PENDING', 'APPROVED', 'REJECTED']
const ALL_TYPES: ConnectionType[] = ['EV_CHARGER', 'RESIDENTIAL', 'SOLAR']

/** SVG drop-pin DivIcon coloured by the request's status. */
function makePinIcon(color: string, selected: boolean): L.DivIcon {
    const size = selected ? 36 : 28
    const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24">
            <path fill="${color}" stroke="${selected ? '#1e3a8a' : '#fff'}" stroke-width="${selected ? 2 : 1.2}"
                d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/>
            <circle cx="12" cy="9" r="2.8" fill="#fff" fill-opacity="0.85"/>
        </svg>`.trim()
    return L.divIcon({
        html: svg,
        className: '',
        iconSize: [size, size],
        iconAnchor: [size / 2, size],
        tooltipAnchor: [0, -size],
    })
}

interface Props {
    requests: ConnectionRequest[]
    selectedId: string | null
    onSelect: (id: string) => void
}

export default function RequestMap({ requests, selectedId, onSelect }: Props) {
    // Active filter sets — all on by default (show everything)
    const [activeStatuses, setActiveStatuses] = useState<Set<RequestStatus>>(new Set(ALL_STATUSES))
    const [activeTypes, setActiveTypes] = useState<Set<ConnectionType>>(new Set(ALL_TYPES))

    function toggleStatus(s: RequestStatus) {
        setActiveStatuses(prev => {
            const next = new Set(prev)
            next.has(s) ? next.delete(s) : next.add(s)
            return next
        })
    }

    function toggleType(t: ConnectionType) {
        setActiveTypes(prev => {
            const next = new Set(prev)
            next.has(t) ? next.delete(t) : next.add(t)
            return next
        })
    }

    const visible = requests.filter(
        r => activeStatuses.has(r.status) && activeTypes.has(r.connection_type)
    )

    return (
        <div className="flex flex-col h-full">

            {/* ── Filter toolbar ── */}
            <div className="shrink-0 px-4 py-2 bg-white border-b flex flex-wrap gap-x-5 gap-y-2 items-center text-xs">
                {/* Status filter */}
                <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-slate-400 font-medium uppercase tracking-wider text-[10px]">Status</span>
                    {ALL_STATUSES.map(s => (
                        <FilterChip
                            key={s}
                            label={STATUS_LABEL[s]}
                            color={STATUS_COLOR[s]}
                            active={activeStatuses.has(s)}
                            onClick={() => toggleStatus(s)}
                        />
                    ))}
                </div>

                {/* Divider */}
                <div className="hidden sm:block h-4 w-px bg-slate-200" />

                {/* Type filter */}
                <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-slate-400 font-medium uppercase tracking-wider text-[10px]">Type</span>
                    {ALL_TYPES.map(t => (
                        <FilterChip
                            key={t}
                            label={TYPE_LABEL[t]}
                            color={TYPE_COLOR[t]}
                            active={activeTypes.has(t)}
                            onClick={() => toggleType(t)}
                        />
                    ))}
                </div>

                {/* Pin count */}
                <span className="ml-auto text-slate-400 text-[10px]">
                    {visible.length} / {requests.length} connections
                </span>
            </div>

            {/* ── Map ── */}
            <div className="flex-1">
                <MapContainer
                    center={[50.5, 8.0]}
                    zoom={4}
                    className="h-full w-full"
                    scrollWheelZoom
                >
                    <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />

                    <MarkerClusterGroup chunkedLoading>
                        {visible.map(req => (
                            <Marker
                                key={req.id}
                                position={[req.latitude, req.longitude]}
                                icon={makePinIcon(STATUS_COLOR[req.status], selectedId === req.id)}
                                eventHandlers={{ click: () => onSelect(req.id) }}
                            >
                                <Tooltip direction="top" offset={[0, -4]}>
                                    <strong>{TYPE_LABEL[req.connection_type]}</strong><br />
                                    {Number(req.requested_load_kw).toFixed(1)} kW · {STATUS_LABEL[req.status]}
                                </Tooltip>
                            </Marker>
                        ))}
                    </MarkerClusterGroup>
                </MapContainer>
            </div>
        </div>
    )
}

// ── Helper components ──────────────────────────────────────────────────────────

interface FilterChipProps {
    label: string
    color: string
    active: boolean
    onClick: () => void
}

function FilterChip({ label, color, active, onClick }: FilterChipProps) {
    return (
        <button
            onClick={onClick}
            className={`flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-all ${active
                    ? 'border-transparent text-white'
                    : 'border-slate-200 bg-white text-slate-400 line-through'
                }`}
            style={active ? { backgroundColor: color, borderColor: color } : {}}
        >
            {label}
        </button>
    )
}
