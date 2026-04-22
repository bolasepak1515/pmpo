import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import './App.css'

interface DataRecord {
  [key: string]: string | number | boolean | null
}

const CONFIG = {
  API_URL: 'https://supermax-pilot.epicorsaas.com/server/api/v2/odata/SGM/BaqSvc/QuickShipment/Data',
  API_KEY: 'UzKdnC1Yf7IKpInhlcEPtBcLbRPaWp6NqOc5xSoGpJyiF',
  AUTH: btoa('manager:!Supermax1234'),
}

const headerMap: Record<string, string> = {
  PORel_Company: 'Company',
  PORel_Plant: 'Plant',
  PODetail_PONUM: 'PONUM',
  PODetail_POLine: 'POLine',
  PODetail_PartNum: 'PartNum',
  PODetail_RevisionNum: 'RevisionNum',
  PODetail_PUM: 'PUM',
  PORel_PORelNum: 'PORelNum',
  PORel_DueDate: 'DueDate',
  PORel_XRelQty: 'Order Qty',
  PartRev_FS_PartRevDesc_c: 'FS_PartRevDesc_c',
  PartRev_FS_PartLength_c: 'FS_PartLength_c',
  PartRev_FS_PartWidth_c: 'FS_PartWidth_c',
  PartRev_FS_PartHeight_c: 'FS_PartHeight_c',
  PartRev_FS_CommercialColor_c: 'FS_CommercialColor_c',
  PartRev_FS_CommentText_c: 'FS_CommentText_c',
  PartRev_FS_Window_c: 'FS_Window_c',
  PartRev_FS_Barcode_c: 'FS_Barcode_c',
  PORel_FS_Lot_c: 'FS_Lot',
  PODetail_FS_GRef_c: 'FS_GRef_c',
  PODetail_FS_MfgDates_c: 'FS_MfgDates_c',
  PODetail_FS_ExpDates_c: 'FS_ExpDates_c',
  Vendor_Name: 'Name',
  RcvDtl_PackSlip: 'PackSlip',
  RcvDtl_OurQty: 'OurQty',
  RcvDtl_Received: 'Received',
  RcvDtl_ReceivedComplete: 'ReceivedComplete',
  RcvDtl_ReceiptDate: 'ReceiptDate',
  POHeader_OrderDat: 'OrderDat',
}

const hiddenKeys = new Set([
  'RowIdent',
  'SysRowID',
  'RowMod',
  'RcvDtl_PackSlip',
  'RcvDtl_OurQty',
  'RcvDtl_Received',
  'RcvDtl_ReceivedComplete',
  'RcvDtl_ReceiptDate',
  'POHeader_OrderDat',
  'POHeader_OrderDate',
])

const boolCols = new Set(['Received', 'ReceivedComplete'])
const dateCols = new Set([
  'DueDate',
  'ReceiptDate',
  'OrderDat',
  'FS_MfgDates_c',
  'FS_ExpDates_c',
])

const CIRCUMFERENCE = 2 * Math.PI * 6
const AUTO_REFRESH_SEC = 30 * 60
const ARTWORK_LINK = 'https://maxterglovemanufacturing-my.sharepoint.com/:f:/g/personal/admin_maxterglovemanufacturing_onmicrosoft_com/IgCcVMVq2mrhQ4hMjRO_C0MjAb6efn3jdvX-Z1lpTcZBFyY?e=qQkC18'

function App() {
  const [allData, setAllData] = useState<DataRecord[]>([])
  const [keys, setKeys] = useState<string[]>([])
  const [filtersVisible, setFiltersVisible] = useState(false)
  const [sortCol, setSortCol] = useState<number | null>(null)
  const [sortDir, setSortDir] = useState(1)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(50)
  const [globalSearch, setGlobalSearch] = useState('')
  const [columnFilters, setColumnFilters] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState('Connecting…')
  const [statusState, setStatusState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [statusTime, setStatusTime] = useState('')
  const [countdownRemaining, setCountdownRemaining] = useState(AUTO_REFRESH_SEC)
  const [refreshing, setRefreshing] = useState(false)
  const [modalData, setModalData] = useState<DataRecord | null>(null)
  const countdownTimerRef = useRef<number | null>(null)

  const fetchData = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true)
      setError(null)
      setStatusState('loading')
      setStatusMessage('Connecting…')
    }

    try {
      const res = await fetch(CONFIG.API_URL, {
        headers: {
          Authorization: `Basic ${CONFIG.AUTH}`,
          'X-API-KEY': CONFIG.API_KEY,
          'Content-Type': 'application/json',
        },
      })

      if (!res.ok) throw new Error(`HTTP ${res.status}`)

      const json = await res.json()

      if (!json.value?.length) {
        setError('No records found.')
        setStatusState('error')
        setStatusMessage('No records found')
        return
      }

      const allCompanies = [...new Set(json.value?.map((i: DataRecord) => i.PORel_Company) || [])]
      console.log('Companies found:', allCompanies)

      console.log('Total records:', json.value?.length || 0)
      console.log('Companies found:', [...new Set(json.value?.map((i: DataRecord) => i.PORel_Company) || [])])

      if (json.value?.length === 0 || json.value === undefined) {
        setError('API returned empty data.')
        setStatusState('error')
        setStatusMessage('No records found')
        return
      }

      const newKeys = Object.keys(json.value[0]).filter(k => !hiddenKeys.has(k))
      setAllData(json.value)
      setKeys(newKeys)
      setColumnFilters(new Array(newKeys.length).fill(''))
      setStatusState('ok')
      setStatusMessage(silent ? `Refreshed · ${json.value.length} records` : `${json.value.length} records loaded`)
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error'
      setError(msg)
      setStatusState('error')
      setStatusMessage(silent ? `Refresh failed: ${msg}` : msg)
    } finally {
      if (!silent) {
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  useEffect(() => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current)
    }

    countdownTimerRef.current = window.setInterval(() => {
      setCountdownRemaining(prev => {
        if (prev <= 1) {
          fetchData(true)
          return AUTO_REFRESH_SEC
        }
        return prev - 1
      })
    }, 1000)

    return () => {
      if (countdownTimerRef.current) {
        clearInterval(countdownTimerRef.current)
      }
    }
  }, [fetchData])

  const filteredData = useMemo(() => {
    const gv = globalSearch.toLowerCase()
    const cf = columnFilters

    return allData.filter(item => {
      const vals = keys.map(k => String(item[k] ?? '').toLowerCase())
      if (gv && !vals.some(v => v.includes(gv))) return false
      for (let j = 0; j < cf.length; j++) {
        if (cf[j] && !vals[j].includes(cf[j].toLowerCase())) return false
      }
      return true
    })
  }, [allData, keys, globalSearch, columnFilters])

  const sortedData = useMemo(() => {
    if (sortCol === null) return filteredData

    const key = keys[sortCol]
    return [...filteredData].sort((a, b) => {
      const av = a[key] ?? ''
      const bv = b[key] ?? ''
      const avNum = Number(av)
      const bvNum = Number(bv)
      if (!isNaN(avNum) && !isNaN(bvNum)) {
        return (avNum - bvNum) * sortDir
      }
      return String(av).localeCompare(String(bv)) * sortDir
    })
  }, [filteredData, sortCol, sortDir, keys])

  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return sortedData.slice(start, start + pageSize)
  }, [sortedData, currentPage, pageSize])

  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize))

  useEffect(() => {
    setStatusTime(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))
  }, [statusMessage])

  const handleSort = (colIdx: number) => {
    if (sortCol === colIdx) {
      setSortDir(prev => prev * -1)
    } else {
      setSortCol(colIdx)
      setSortDir(1)
    }
  }

  const handleManualRefresh = () => {
    setRefreshing(true)
    setCountdownRemaining(AUTO_REFRESH_SEC)
    fetchData(true).finally(() => setRefreshing(false))
  }

  const handleGlobalSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setGlobalSearch(e.target.value)
    setCurrentPage(1)
  }

  const handleColumnFilter = (idx: number, value: string) => {
    const newFilters = [...columnFilters]
    newFilters[idx] = value
    setColumnFilters(newFilters)
    setCurrentPage(1)
  }

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
  }

  const handlePageSizeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setPageSize(Number(e.target.value))
    setCurrentPage(1)
  }

  const toggleFilters = () => {
    setFiltersVisible(prev => !prev)
  }

  const clearAllFilters = () => {
    setGlobalSearch('')
    setColumnFilters(keys.map(() => ''))
    setCurrentPage(1)
  }

  const formatDate = (val: string) => {
    if (!val) return ''
    const d = new Date(val)
    return isNaN(d.getTime())
      ? val
      : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  }

  const formatCell = (_key: string, val: string | number | boolean | null, col: string) => {
    if (val === null || val === undefined || val === '') return ''
    if (boolCols.has(col)) {
      const yes = val === true || val === 'true'
      return `<span class="${yes ? 'badge-true' : 'badge-false'}">${yes ? 'Yes' : 'No'}</span>`
    }
    if (dateCols.has(col)) return formatDate(val as string)
    return String(val)
  }

  const getDisplayValue = (_key: string, val: string | number | boolean | null, col: string) => {
    const formatted = formatCell(_key, val, col)
    if (formatted) return { __html: formatted }
    return null
  }

  const showDetails = (row: DataRecord) => {
    setModalData(row)
  }

  const closeModal = () => {
    setModalData(null)
  }

  const countdownPercent = countdownRemaining / AUTO_REFRESH_SEC
  const countdownOffset = CIRCUMFERENCE * (1 - countdownPercent)
  const countdownMin = Math.floor(countdownRemaining / 60)
  const countdownSec = countdownRemaining % 60
  const countdownLabel = `${String(countdownMin).padStart(2, '0')}:${String(countdownSec).padStart(2, '0')}`

  const renderPagination = () => {
    const pages: (number | string)[] = []
    const total = totalPages
    const cur = currentPage

    if (total <= 7) {
      for (let i = 1; i <= total; i++) pages.push(i)
    } else if (cur <= 4) {
      pages.push(1, 2, 3, 4, 5, '…', total)
    } else if (cur >= total - 3) {
      pages.push(1, '…', total - 4, total - 3, total - 2, total - 1, total)
    } else {
      pages.push(1, '…', cur - 1, cur, cur + 1, '…', total)
    }

    return pages
  }

  const paginationInfo = () => {
    const total = sortedData.length
    if (total === 0) return 'Showing <strong>0–0</strong> of <strong>0</strong>'
    const start = (currentPage - 1) * pageSize + 1
    const end = Math.min(currentPage * pageSize, total)
    return `Showing <strong>${start}–${end}</strong> of <strong>${total}</strong>`
  }

  const recordCountText = () => {
    if (sortedData.length === allData.length) {
      return `${allData.length} rows`
    }
    return `${sortedData.length} / ${allData.length}`
  }

  return (
    <>
      <div className="header">
        <div className="header-left">
          <span className="eyebrow">Packaging Material</span>
          <h1>Purchase Order</h1>
        </div>
        <span className="record-count">{loading ? '—' : recordCountText()}</span>
      </div>

      <div className="wrapper">
        <div className="toolbar">
          <div className="toolbar-left">
            <div className="global-search">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.35-4.35" />
              </svg>
              <input
                type="text"
                placeholder="Search all columns…"
                value={globalSearch}
                onChange={handleGlobalSearch}
              />
            </div>
            <button
              className={`pill-btn ${filtersVisible ? 'active' : ''}`}
              onClick={toggleFilters}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
              </svg>
              Filters
            </button>
          </div>
          <div className="toolbar-right">
            <div className="refresh-countdown" title="Auto-refresh every 30 min">
              <div className="countdown-ring">
                <svg width="16" height="16" viewBox="0 0 16 16">
                  <circle className="countdown-track" cx="8" cy="8" r="6" />
                  <circle
                    className="countdown-fill"
                    cx="8"
                    cy="8"
                    r="6"
                    strokeDasharray="37.7"
                    strokeDashoffset={countdownOffset}
                  />
                </svg>
              </div>
              <span>{countdownLabel}</span>
            </div>
            <button
              className={`refresh-btn ${refreshing ? 'spinning' : ''}`}
              onClick={handleManualRefresh}
              title="Refresh now"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
                <path d="M21 3v5-5h-5" />
                <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
                <path d="M8 16H3v5" />
              </svg>
            </button>
            <button className="pill-btn" onClick={clearAllFilters}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
              Clear
            </button>
            <a className="pill-btn artwork-btn" href={ARTWORK_LINK} target="_blank" rel="noopener noreferrer">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
                <polyline points="10 9 9 9 8 9" />
              </svg>
              ArtWork
            </a>
          </div>
        </div>

        {loading ? (
          <div className="loader-container">
            <div className="state-message">
              <div className="spinner"></div>
              <span>Fetching records…</span>
            </div>
          </div>
        ) : error ? (
          <div className="loader-container">
            <div className="state-message">
              <span>{error}</span>
            </div>
          </div>
        ) : (
          <>
            <div className={`table-scroll ${keys.length === 0 ? 'hidden' : ''}`}>
              <table>
                <thead>
                  <tr>
                    {keys.map((key, idx) => {
                      const col = headerMap[key] || key
                      return (
                        <th
                          key={key}
                          onClick={() => handleSort(idx)}
                          className={
                            sortCol === idx
                              ? sortDir === 1
                                ? 'sort-asc'
                                : 'sort-desc'
                              : ''
                          }
                        >
                          <div className="col-label">
                            <span>{col}</span>
                            <span className="sort-icon">
                              {sortCol === idx ? (sortDir === 1 ? '↑' : '↓') : '↕'}
                            </span>
                          </div>
                        </th>
                      )
                    })}
                  </tr>
                  <tr className={`filter-row ${filtersVisible ? '' : 'hidden'}`}>
                    {keys.map((key, idx) => (
                      <th key={`filter-${key}`}>
                        <input
                          type="text"
                          placeholder={headerMap[key] || key}
                          value={columnFilters[idx] || ''}
                          onChange={e => handleColumnFilter(idx, e.target.value)}
                        />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {paginatedData.map((item, ri) => (
                    <tr
                      key={(item.SysRowID as string) || ri}
                      onClick={() => showDetails(item)}
                      style={{ animationDelay: `${Math.min(ri * 0.008, 0.18)}s` }}
                    >
                      {keys.map(key => {
                        const col = headerMap[key] || key
                        const displayValue = getDisplayValue(key, item[key], col)
                        return (
                          <td
                            key={key}
                            data-col={col}
                            {...(displayValue ? { dangerouslySetInnerHTML: displayValue } : { textContent: item[key] ?? '' })}
                          />
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={`pagination-bar ${keys.length === 0 ? 'hidden' : ''}`}>
              <span
                className="pagination-info"
                dangerouslySetInnerHTML={{ __html: paginationInfo() }}
              />
              <div className="pagination-controls">
                <button
                  className="pg-btn"
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage <= 1}
                >
                  ‹
                </button>
                {renderPagination().map((p, idx) =>
                  p === '…' ? (
                    <button key={`ellipsis-${idx}`} className="pg-btn pg-ellipsis" disabled>
                      …
                    </button>
                  ) : (
                    <button
                      key={p}
                      className={`pg-btn ${p === currentPage ? 'active' : ''}`}
                      onClick={() => handlePageChange(p as number)}
                    >
                      {p}
                    </button>
                  )
                )}
                <button
                  className="pg-btn"
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage >= totalPages}
                >
                  ›
                </button>
              </div>
              <div className="pagination-right">
                <span className="page-size-label">Rows per page</span>
                <select
                  className="page-size-select"
                  value={pageSize}
                  onChange={handlePageSizeChange}
                >
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value={200}>200</option>
                </select>
              </div>
            </div>
          </>
        )}

        <div className="statusbar">
          <div>
            <span className={`statusbar-dot ${statusState === 'loading' ? 'loading' : statusState === 'error' ? 'error' : ''}`}></span>
            <span>{statusMessage}</span>
          </div>
          <span>{statusTime}</span>
        </div>
      </div>

      <div className={`modal-overlay ${modalData ? 'open' : ''}`} onClick={closeModal}>
        <div className="modal-box" onClick={e => e.stopPropagation()}>
          <div className="modal-header">
            <div className="modal-title">Record Details</div>
            <button className="close-btn" onClick={closeModal}>✕</button>
          </div>
          <div className="modal-content">
            {modalData && keys.map(key => {
              const val = modalData[key]
              if (val === null || val === undefined || val === '') return null
              const colLabel = headerMap[key] || key
              return (
                <div className="detail-item" key={key}>
                  <span className="detail-label">{colLabel}</span>
                  <span className="detail-value">{val}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </>
  )
}

export default App