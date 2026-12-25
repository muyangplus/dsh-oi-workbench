/**
 * Inline SVG glyphs for the AlgoHone panel.
 *
 * The sidebar row glyph is the only DOM this plugin owns inside the
 * shell-owned row, so it carries `data-dsh-panel-entry="algohone"` (the
 * semantic anchor skins resolve panel rows through). Every glyph strokes
 * `currentColor` and inherits the shell's text color, so light, dark and skinned
 * themes all render correctly.
 *
 * @module @muyangplus/algohone/client/icons
 */
import type { ReactElement, ReactNode } from 'react'

/** The shell's icon share: square edge and selection state. */
export interface WorkbenchIconProps {
  readonly size: number
  readonly active: boolean
}

/** Props every small panel glyph accepts. */
export interface GlyphProps {
  readonly size?: number
}

/** Shared drawing attributes for the 16px glyph grid. */
const GLYPH = {
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const

/** Shared drawing attributes for larger area glyphs (stat tiles). */
const TILE_GLYPH = { ...GLYPH, strokeWidth: 1.2 } as const

/**
 * The sidebar row glyph: a small terminal/box hybrid standing for the
 * problem-setting workbench.
 * @param props - the shell's icon share.
 * @returns the decorative workbench glyph.
 */
export function WorkbenchIcon({ size, active }: WorkbenchIconProps): ReactElement {
  return (
    <svg
      {...GLYPH}
      data-dsh-panel-entry="algohone"
      width={size}
      height={size}
      strokeWidth={active ? 1.55 : 1.3}
    >
      <rect x="1.9" y="2.6" width="12.2" height="10.8" rx="2.2" />
      <path d="M4.7 6.2 6.6 8l-1.9 1.8" />
      <path d="M8.6 9.8h2.7" />
    </svg>
  )
}

/** Wrap one small glyph body in the shared 16px SVG frame. */
function Glyph({ size = 14, children }: GlyphProps & { readonly children: ReactNode }): ReactElement {
  return (
    <svg {...GLYPH} width={size} height={size} strokeWidth="1.4">
      {children}
    </svg>
  )
}

/** Refresh / reload snapshot. */
export function RefreshIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <path d="M13.4 8a5.4 5.4 0 1 1-1.6-3.8" />
      <path d="M13.4 2.6v2.5h-2.5" />
    </Glyph>
  )
}

/** Check / validate. */
export function CheckIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <path d="M3.2 8.4 6.4 11.6 12.8 4.6" />
    </Glyph>
  )
}

/** Package / build. */
export function BoxIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <path d="M8 1.9 14 5.2v6.2L8 14.7 2 11.4V5.2z" />
      <path d="M2 5.2 8 8.5l6-3.3" />
      <path d="M8 8.5v6.2" />
    </Glyph>
  )
}

/** Run / local judge. */
export function PlayIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <path d="M4.8 3.2 12.6 8l-7.8 4.8z" />
    </Glyph>
  )
}

/** Open the problem directory. */
export function FolderIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <path d="M2 3.6h4l1.5 1.6h6.5v7.2H2z" />
      <path d="M2 6.2h12" />
    </Glyph>
  )
}

/** Add / create. */
export function PlusIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <path d="M8 3v10M3 8h10" />
    </Glyph>
  )
}

/** Delete. */
export function TrashIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <path d="M2.8 4.7h10.4" />
      <path d="M6 4.7V3.1h4v1.6" />
      <path d="M4.2 4.7l.6 8.2h6.4l.6-8.2" />
    </Glyph>
  )
}

/** OJ connection test. */
export function PlugIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <path d="M5.6 2.2v3.1M10.4 2.2v3.1" />
      <path d="M3.4 5.3h9.2v1.9a4.6 4.6 0 0 1-9.2 0z" />
      <path d="M8 12.1v1.9" />
    </Glyph>
  )
}

/** Dismiss. */
export function CloseIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <path d="M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6" />
    </Glyph>
  )
}

/** Terminal output / command log. */
export function TerminalIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <rect x="1.9" y="2.6" width="12.2" height="10.8" rx="1.8" />
      <path d="M4.4 6.2 6.4 8l-2 1.8" />
      <path d="M8.2 9.8h3.2" />
    </Glyph>
  )
}

/** Help / documentation. */
export function HelpIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <circle cx="8" cy="8" r="6.1" />
      <path d="M6.2 6.1a1.85 1.85 0 1 1 2.7 1.65c-.55.32-.9.85-.9 1.6" />
      <path d="M8 11.9h.01" />
    </Glyph>
  )
}

/** Contest / trophy. */
export function TrophyIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <path d="M5 2.6h6v3.3a3 3 0 0 1-6 0z" />
      <path d="M5 3.8H3.2v1.1a3 3 0 0 0 1.9 2.7M11 3.8h1.8v1.1a3 3 0 0 1-1.9 2.7" />
      <path d="M8 8.9v2.4M5.8 13.4h4.4" />
    </Glyph>
  )
}

/** Templates glyph: a sheet with a heading and two columns. */
export function TemplateIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <rect x="2.4" y="2.4" width="11.2" height="11.2" rx="1.8" />
      <path d="M2.4 6h11.2M7 6v7.6" />
    </Glyph>
  )
}

/** Stats tile glyph: grid of small panels. */
export function DashboardIcon(props: GlyphProps): ReactElement {
  return (
    <svg {...TILE_GLYPH} width={props.size ?? 16} height={props.size ?? 16}>
      <rect x="2" y="2" width="5" height="5" rx="1.1" />
      <rect x="9" y="2" width="5" height="5" rx="1.1" />
      <rect x="2" y="9" width="5" height="5" rx="1.1" />
      <rect x="9" y="9" width="5" height="5" rx="1.1" />
    </svg>
  )
}

/** Stats tile glyph: problem list. */
export function ListIcon(props: GlyphProps): ReactElement {
  return (
    <svg {...TILE_GLYPH} width={props.size ?? 16} height={props.size ?? 16}>
      <path d="M3 4.5h2M6.5 4.5h6.5M3 8h2M6.5 8h6.5M3 11.5h2M6.5 11.5h6.5" />
    </svg>
  )
}

/** Return from a detail pane to its list. */
export function BackIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <path d="M9.8 3.4 5.2 8l4.6 4.6" />
    </Glyph>
  )
}

/** Overview. */
export function HomeIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <path d="M2.6 7.4 8 2.9l5.4 4.5v5.7H2.6z" />
      <path d="M6.5 13.1V9.4h3v3.7" />
    </Glyph>
  )
}

/** Paper plane: send to an agent. */
export function SendIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <path d="M14 2 7.2 8.8M14 2l-4.4 12-2.4-5.2L2 6.4 14 2Z" />
    </Glyph>
  )
}

/** Publish to an OJ. */
export function UploadIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <path d="M8 10.6V2.8M4.8 6 8 2.8 11.2 6" />
      <path d="M2.8 10.8v2.4h10.4v-2.4" />
    </Glyph>
  )
}

/** Software update. */
export function DownloadIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <path d="M8 2.8v7.8M4.8 7.4 8 10.6l3.2-3.2" />
      <path d="M2.8 13.2h10.4" />
    </Glyph>
  )
}

/** Eye: preview. */
export function EyeIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <path d="M1.5 8S4 3.6 8 3.6 14.5 8 14.5 8 12 12.4 8 12.4 1.5 8 1.5 8z" />
      <circle cx="8" cy="8" r="2" />
    </Glyph>
  )
}

/** Versions of the problems. */
export function BranchIcon(props: GlyphProps): ReactElement {
  return (
    <Glyph {...props}>
      <circle cx="4.5" cy="3.5" r="1.8" />
      <circle cx="4.5" cy="12.5" r="1.8" />
      <circle cx="11.5" cy="5.5" r="1.8" />
      <path d="M4.5 5.3v5.4M11.5 7.3c0 2.2-2.6 2.4-4.4 2.8-1.2.3-2 .5-2.6 1" />
    </Glyph>
  )
}
