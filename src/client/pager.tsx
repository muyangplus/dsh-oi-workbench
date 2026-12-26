/**
 * Page numbers below a long table.
 *
 * @module @muyangplus/algohone/client/pager
 */
import type { ReactElement } from 'react'

import { pageNumbers } from '../api/filter.js'

export const PAGE_SIZES = [20, 50, 100] as const

export function Pager(props: {
  /** Current page, from 0. */
  readonly page: number
  readonly size: number
  readonly total: number
  readonly onPage: (page: number) => void
  readonly onSize: (size: number) => void
}): ReactElement {
  const { page, size, total, onPage } = props
  const pages = Math.ceil(total / size)
  return (
    <nav className="aho-pager" aria-label="翻页">
      <span>第 {page * size + 1}–{Math.min(total, (page + 1) * size)} 个，共 {total} 个</span>
      {pages < 2 ? null : (
        <div>
          <button type="button" aria-label="上一页" disabled={page === 0} onClick={() => onPage(page - 1)}>‹</button>
          {pageNumbers(page, pages).map((at, index) => (at === null ? <span key={`gap-${index}`}>…</span> : (
            <button type="button" key={at} className={at === page ? 'is-active' : undefined} aria-label={`第 ${at + 1} 页`} aria-current={at === page ? 'page' : undefined} onClick={() => onPage(at)}>{at + 1}</button>
          )))}
          <button type="button" aria-label="下一页" disabled={page === pages - 1} onClick={() => onPage(page + 1)}>›</button>
        </div>
      )}
      <select className="aho-select" aria-label="每页数量" value={size} onChange={(event) => props.onSize(Number(event.target.value))}>
        {PAGE_SIZES.map((count) => <option key={count} value={count}>每页 {count} 个</option>)}
      </select>
    </nav>
  )
}
