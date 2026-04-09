import type { ConnectionType } from '../types'

const CONFIG: Record<ConnectionType, { label: string; classes: string }> = {
    EV_CHARGER: { label: 'EV Charger', classes: 'bg-blue-100   text-blue-800' },
    RESIDENTIAL: { label: 'Residential', classes: 'bg-purple-100 text-purple-800' },
    SOLAR: { label: 'Solar', classes: 'bg-yellow-100 text-yellow-800' },
}

export default function TypeBadge({ type }: { type: ConnectionType }) {
    const { label, classes } = CONFIG[type]
    return (
        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${classes}`}>
            {label}
        </span>
    )
}
