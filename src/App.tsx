import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import './App.css'

type Page = 'dashboard' | 'records' | 'calendar' | 'delivery' | 'postatus'


interface DataRecord {
  [key: string]: string | number | boolean | null
}

const CONFIG = {
  API_URL: import.meta.env.VITE_API_URL2 || '/api/epicor',
  API_KEY: import.meta.env.VITE_API_KEY,
  AUTH: btoa(import.meta.env.VITE_AUTH || ''),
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
  PORel_DueDate: 'Delivery Date',
  PORel_XRelQty: 'Order Qty',
  PartRev_FS_PartRevDesc_c: 'FS_PartRevDesc_c',
  PartRev_FS_PartLength_c: 'FS_PartLength_c',
  PartRev_FS_PartWidth_c: 'FS_PartWidth_c',
  PartRev_FS_PartHeight_c: 'FS_PartHeight_c',
  PartRev_FS_CommercialColor_c: 'FS_CommercialColor_c',
  PartRev_FS_CommentText_c: 'FS_CommentText_c',
  PartRev_FS_Window_c: 'FS_Window_c',
  PartRev_FS_Barcode_c: 'Barcode',
  PartRev_FS_PartRevBarcode_c: 'Part Rev Barcode',
  PORel_FS_Lot_c: 'FS_Lot',
  PODetail_FS_GRef_c: 'FS_GRef_c',
  PODetail_FS_MfgDates_c: 'FS_MfgDates_c',
  PODetail_FS_ExpDates_c: 'FS_ExpDates_c',
  PODetail1_Company: 'Company',
  PODetail1_PONUM: 'PONUM',
  PODetail1_POLine: 'POLine',
  PODetail1_PartNum: 'PartNum',
  PODetail1_RevisionNum: 'RevisionNum',
  PODetail1_PUM: 'PUM',
  PODetail1_FS_GRef_c: 'GRef',
  PODetail1_FS_MfgDates_c: 'Mfg Date',
  PODetail1_FS_ExpDates_c: 'Exp Date',
  PODetail1_IUM: 'IUM',
  PODetail1_FS_Lot_c: 'FS_Lot',
  PODetail1_FS_Barcode_c: 'Long UDI',
  Vendor_Name: 'Name',
  RcvDtl_PackSlip: 'PackSlip',
  RcvDtl_OurQty: 'Received Qty',
  RcvDtl_Received: 'Received',
  RcvDtl_ReceivedComplete: 'ReceivedComplete',
  RcvDtl_ReceiptDate: 'ReceiptDate',
  POHeader_OrderDat: 'OrderDat',
  Calculated_ConverRev: 'Revision',
  PODetail1_FS_PartLength_c: 'Length',
  PODetail1_FS_PartWidth_c: 'Width',
  PODetail1_FS_PartHeight_c: 'Height',
  PODetail1_FS_Window_c: 'Window',
  PODetail1_FS_Window2_c: 'Window 2',
  RcvDtl_IUM: 'IUM',
  PODetail1_FS_CommercialColor_c: 'Color',
  PODetail1_FS_CommentText_c: 'Comment',
  PODetail1_FS_PartRevBarcode_c: 'Barcode',
  PODetail1_FS_PartRevDesc_c: 'Description',
  PODetail1_FS_CommercialColor: 'Color',
  PODetail1_FS_PartRevBarcode: 'Barcode',
  PODetail1_FS_PartRevDesc: 'Description',
  Part1_ClassID: 'ClassID',
  PODetail_Part1_ClassID: 'ClassID',
  PODetail_ClassID: 'ClassID',
  PODetail1_ClassID: 'ClassID',
  Calculated_ReceivedQty: 'Received Qty (Calc)',
  Calculated_ReceiptDateMax: 'Receipt Date Max',
  Calculated_CountPackingSlip: 'Count Packing Slip',
  Calculated_ListPackingSlip: 'List Packing Slip',
  Calculated_CountReceived: 'Count Received',
}

const hiddenKeys = new Set([
  'RowIdent',
  'SysRowID',
  'RowMod',
  'POHeader_OrderDat',
  'POHeader_OrderDate',
])

const boolCols = new Set(['Received', 'ReceivedComplete'])
const dateCols = new Set([
  'Delivery Date',
  'ReceiptDate',
  'OrderDat',
  'FS_MfgDates_c',
  'FS_ExpDates_c',
  'Receipt Date Max',
])

const AUTO_REFRESH_SEC = 30 * 60

const CountdownTimer = ({ onRefresh, autoRefreshSec }: { onRefresh: (silent?: boolean) => void, autoRefreshSec: number }) => {
  const [countdownRemaining, setCountdownRemaining] = useState(autoRefreshSec)

  useEffect(() => {
    const timerId = window.setInterval(() => {
      setCountdownRemaining(prev => {
        if (prev <= 1) {
          onRefresh(true)
          return autoRefreshSec
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timerId)
  }, [onRefresh, autoRefreshSec])

  const mins = Math.floor(countdownRemaining / 60)
  const secs = countdownRemaining % 60
  const countdownLabel = `${mins}:${secs.toString().padStart(2, '0')}`

  return (
    <div className="sync-badge" style={{ marginLeft: 'auto', background: 'transparent', border: 'none' }}>
      <i className="fas fa-clock" style={{ marginRight: '6px', opacity: 0.5 }}></i> {countdownLabel} to auto-refresh
    </div>
  )
}

const formatDate = (val: string) => {
  if (!val) return ''
  const d = new Date(val)
  return isNaN(d.getTime())
    ? val
    : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

const getDateKey = (val: any) => {
  if (!val) return null
  const d = new Date(val)
  if (isNaN(d.getTime())) return null
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

const getDeliveryDate = (item: DataRecord) => {
  return (item.PORel_DueDate || item.PORel_PromiseDt || '') as string
}

const POGroupContent = ({ group, showHeader = true, onClose, onExport, pdfLoading }: {
  group: any
  showHeader?: boolean
  onClose?: () => void
  onExport?: () => void
  pdfLoading?: boolean
}) => {
  const firstItem = group.lines?.values()?.next()?.value?.items?.[0] || {}
  const poNum = group.poNum || '-'
  const company = group.company || '-'
  const plant = group.plant || '-'
  const vendor = group.vendor || '-'
  const orderDate = group.orderDate || '-'
  const deliveryDate = group.deliveryDate || '-'
  const gref = group.gref || '-'

  let pkmtInfo: Record<string, string> | null = null
  const firstPKMTLine = Array.from(group.lines?.values() || []).find((line: any) => {
    const fi = line.items?.[0] || {}
    const classId = fi['Part1_ClassID'] || fi['PODetail_Part1_ClassID'] || fi['PODetail_ClassID'] || fi['PODetail1_ClassID'] || ''
    return classId === 'PKMT'
  })
  if (firstPKMTLine) {
    const item = firstPKMTLine.items?.[0] || {}
    const pl = item['PODetail1_FS_PartLength_c'] || ''
    const pw = item['PODetail1_FS_PartWidth_c'] || ''
    const ph = item['PODetail1_FS_PartHeight_c'] || ''
    const w1 = item['PODetail1_FS_Window_c'] || ''
    const w2 = item['PODetail1_FS_Window2_c'] || ''
    pkmtInfo = {
      dimension: (pl || pw || ph) ? `${pl || '-'} x ${pw || '-'} x ${ph || '-'}` : '-',
      window: `${w1}${w1 && w2 ? ' , ' : ''}${w2}`,
      material: item['PODetail1_FS_CommentText_c'] || '-',
      printing: item['PODetail1_FS_CommercialColor_c'] || '-',
      mfgDate: item['PODetail1_FS_MfgDates_c'] || '-',
      expDate: item['PODetail1_FS_ExpDates_c'] || '-',
    }
  }

  const renderContent = () => (
    <div data-po-content style={{ padding: '0 20px 20px', maxHeight: showHeader ? '80vh' : 'none', overflowY: showHeader ? 'auto' : 'visible' }}>
      <div style={{ paddingTop: '18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '12px' }}>
          <span style={{ fontSize: '10px', fontWeight: 500, letterSpacing: '0.08em', color: '#1a5fa8', textTransform: 'uppercase' }}>Order Information</span>
          <div style={{ flex: 1, height: '0.5px', background: 'var(--color-border-tertiary)' }}></div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: '8px', marginBottom: '8px' }}>
          <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
            <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>PO Num</div>
            <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{poNum}</div>
          </div>
          <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
            <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>Company</div>
            <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{company}</div>
          </div>
          <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
            <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>Plant</div>
            <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--color-text-primary)', whiteSpace: 'normal', overflowWrap: 'break-word' }}>{plant}</div>
          </div>
          <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
            <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>Vendor</div>
            <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--color-text-primary)', whiteSpace: 'normal', overflowWrap: 'break-word' }}>{vendor}</div>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: '8px' }}>
          <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
            <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>Order Date</div>
            <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--color-text-primary)', whiteSpace: 'normal', overflowWrap: 'break-word' }}>{orderDate}</div>
          </div>
          <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
            <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>Delivery Due</div>
            <div style={{ fontSize: '14px', fontWeight: 500, color: '#1a5fa8', whiteSpace: 'normal', overflowWrap: 'break-word' }}>{deliveryDate}</div>
          </div>
          <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
            <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>GRef</div>
            <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{gref}</div>
          </div>
          <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
            <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>PO Status</div>
            <div style={{ fontSize: '14px', fontWeight: 500, color: '#10b981' }}>In Progress</div>
          </div>
        </div>
      </div>

      <div style={{ paddingTop: '18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px' }}>
          <span style={{ fontSize: '10px', fontWeight: 500, letterSpacing: '0.08em', color: '#0f6e56', textTransform: 'uppercase' }}>Line Order Items</span>
          <div style={{ flex: 1, height: '0.5px', background: 'var(--color-border-tertiary)' }}></div>
        </div>
        <div style={{ border: '1px solid #e2e8f0', borderRadius: '6px', overflow: 'hidden' }}>
          <table style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', fontSize: '11px', background: '#fff' }}>
            <colgroup>
              <col style={{ width: '4%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '70%' }} />
              <col style={{ width: '15%' }} />
            </colgroup>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                <th style={{ padding: '7px 4px', textAlign: 'center', fontWeight: 600, color: '#475569', borderBottom: '1px solid #e2e8f0', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.04em', whiteSpace: 'normal' }}>Line</th>
                <th style={{ padding: '7px 4px', textAlign: 'left', fontWeight: 600, color: '#475569', borderBottom: '1px solid #e2e8f0', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.04em', whiteSpace: 'normal' }}>Part #</th>
                <th style={{ padding: '7px 4px', textAlign: 'left', fontWeight: 600, color: '#475569', borderBottom: '1px solid #e2e8f0', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.04em', whiteSpace: 'normal' }}>Description</th>
                <th style={{ padding: '7px 4px', textAlign: 'right', fontWeight: 600, color: '#475569', borderBottom: '1px solid #e2e8f0', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.04em', whiteSpace: 'normal' }}>Quantity</th>
              </tr>
            </thead>
            <tbody>
              {Array.from(group.lines?.values() || []).sort((a: any, b: any) => Number(a.poLine) - Number(b.poLine)).map((line: any, idx: number) => {
                const firstLineItem = line.items?.[0] || {};
                const classId = firstLineItem['Part1_ClassID'] || firstLineItem['PODetail_Part1_ClassID'] || firstLineItem['PODetail_ClassID'] || firstLineItem['PODetail1_ClassID'] || '';
                const revision = firstLineItem['Calculated_ConverRev'] || firstLineItem['PODetail_RevisionNum'] || firstLineItem['PODetail1_RevisionNum'] || '';
                const showRevision = classId === 'PKMT' && revision;
                return (
                  <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '8px 4px', textAlign: 'center', verticalAlign: 'middle', color: '#64748b', fontWeight: 500 }}>{line.poLine}</td>
                    <td style={{ padding: '8px 4px', verticalAlign: 'middle', fontFamily: "'SF Mono', 'Fira Code', 'Consolas', monospace", fontSize: '11px', fontWeight: 500, color: '#1e293b', overflowWrap: 'break-word', wordBreak: 'break-word', whiteSpace: 'normal' }}>
                      {showRevision ? `${firstLineItem['PODetail1_PartNum']} (${revision})` : (firstLineItem['PODetail1_PartNum'] || '-')}
                    </td>
                    <td style={{ padding: '8px 4px', verticalAlign: 'top', overflowWrap: 'break-word', wordBreak: 'break-word', whiteSpace: 'normal' }}>
                      <div style={{ fontWeight: 500, fontSize: '11px', color: '#1e293b', lineHeight: 1.4, marginBottom: '4px', wordBreak: 'break-word', overflowWrap: 'break-word', width: '100%' }}>{firstLineItem['PODetail1_FS_PartRevDesc_c'] || '-'}</div>
                      {classId === 'PKMT' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                          <div style={{ fontSize: '10px', color: '#94a3b8', wordBreak: 'break-all', overflowWrap: 'break-word' }}><span style={{ color: '#64748b', fontWeight: 500 }}>Barcode:</span> {firstLineItem['PODetail1_FS_PartRevBarcode_c'] || '-'}</div>
                          <div style={{ fontSize: '10px', color: '#94a3b8', wordBreak: 'break-all', overflowWrap: 'break-word' }}><span style={{ color: '#64748b', fontWeight: 500 }}>Long UDI:</span> {firstLineItem['PODetail1_FS_Barcode_c'] || '-'}</div>
                          <div style={{ fontSize: '10px', color: '#94a3b8', wordBreak: 'break-all', overflowWrap: 'break-word' }}><span style={{ color: '#64748b', fontWeight: 500 }}>Lot #:</span> {firstLineItem['PODetail1_FS_Lot_c'] || '-'}</div>
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '8px 4px', textAlign: 'right', verticalAlign: 'middle', fontWeight: 600, fontSize: '12px', color: '#0f172a', whiteSpace: 'nowrap' }}>{line.totalQty.toLocaleString()} {line.unit}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {group.noted && (
        <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '10px 13px', marginTop: '10px' }}>
          <div style={{ fontSize: '10px', color: '#94a3b8', marginBottom: '4px' }}>Noted</div>
          <div style={{ fontSize: '11px', color: '#1e293b', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', lineHeight: '1.5' }}>{group.noted}</div>
        </div>
      )}

      {pkmtInfo && (
        <div style={{ paddingTop: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px' }}>
            <span style={{ fontSize: '10px', fontWeight: 500, letterSpacing: '0.08em', color: '#0f6e56', textTransform: 'uppercase' }}>Information</span>
            <div style={{ flex: 1, height: '0.5px', background: 'var(--color-border-tertiary)' }}></div>
          </div>
          <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '10px 13px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: '8px' }}>
              <div style={{ fontSize: '10px', color: '#94a3b8', whiteSpace: 'normal', overflowWrap: 'break-word' }}><span style={{ color: '#64748b', fontWeight: 500 }}>Dimension (mm):</span> {pkmtInfo.dimension}</div>
              <div style={{ fontSize: '10px', color: '#94a3b8', whiteSpace: 'normal', overflowWrap: 'break-word' }}><span style={{ color: '#64748b', fontWeight: 500 }}>Window:</span> {pkmtInfo.window || '-'}</div>
              <div style={{ fontSize: '10px', color: '#94a3b8', whiteSpace: 'normal', overflowWrap: 'break-word' }}><span style={{ color: '#64748b', fontWeight: 500 }}>Material:</span> {pkmtInfo.material}</div>
              <div style={{ fontSize: '10px', color: '#94a3b8', whiteSpace: 'normal', overflowWrap: 'break-word' }}><span style={{ color: '#64748b', fontWeight: 500 }}>Printing:</span> {pkmtInfo.printing}</div>
              <div style={{ fontSize: '10px', color: '#94a3b8', whiteSpace: 'normal', overflowWrap: 'break-word' }}><span style={{ color: '#64748b', fontWeight: 500 }}>MFG Date:</span> {pkmtInfo.mfgDate}</div>
              <div style={{ fontSize: '10px', color: '#94a3b8', whiteSpace: 'normal', overflowWrap: 'break-word' }}><span style={{ color: '#64748b', fontWeight: 500 }}>EXP Date:</span> {pkmtInfo.expDate}</div>
            </div>
          </div>
        </div>
      )}

      <div style={{ paddingTop: '18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px' }}>
          <span style={{ fontSize: '10px', fontWeight: 500, letterSpacing: '0.08em', color: '#6f42c1', textTransform: 'uppercase' }}>Release Schedule</span>
          <div style={{ flex: 1, height: '0.5px', background: 'var(--color-border-tertiary)' }}></div>
        </div>
        <div style={{ border: '1px solid #e2e8f0', borderRadius: '6px', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px', background: '#fff' }}>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                <th style={{ padding: '7px 10px', textAlign: 'center', fontWeight: 600, color: '#475569', borderBottom: '1px solid #e2e8f0', width: '60px', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.04em', whiteSpace: 'normal' }}>Line</th>
                <th style={{ padding: '7px 10px', textAlign: 'center', fontWeight: 600, color: '#475569', borderBottom: '1px solid #e2e8f0', width: '44px', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.04em', whiteSpace: 'normal' }}>Rel</th>
                <th style={{ padding: '7px 10px', textAlign: 'left', fontWeight: 600, color: '#475569', borderBottom: '1px solid #e2e8f0', width: '130px', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.04em', whiteSpace: 'normal' }}>Part Number</th>
                <th style={{ padding: '7px 10px', textAlign: 'left', fontWeight: 600, color: '#475569', borderBottom: '1px solid #e2e8f0', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.04em', whiteSpace: 'normal' }}>Due Date</th>
                <th style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 600, color: '#475569', borderBottom: '1px solid #e2e8f0', width: '80px', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.04em', whiteSpace: 'normal' }}>Order</th>
                <th style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 600, color: '#475569', borderBottom: '1px solid #e2e8f0', width: '80px', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.04em', whiteSpace: 'normal' }}>Receipt</th>
              </tr>
            </thead>
            <tbody>
              {Array.from(group.lines?.values() || []).sort((a: any, b: any) => Number(a.poLine) - Number(b.poLine)).map((line: any, li: number) =>
                line.items?.map((item: any, itemIdx: number) => (
                  <tr key={`${li}-${itemIdx}`} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '7px 10px', textAlign: 'center', verticalAlign: 'middle', fontWeight: 600, color: '#6f42c1', fontSize: '11px' }}>{line.poLine}</td>
                    <td style={{ padding: '7px 10px', textAlign: 'center', verticalAlign: 'middle', color: '#64748b' }}>{item.PORel_PORelNum || '-'}</td>
                    <td style={{ padding: '7px 10px', verticalAlign: 'middle', fontFamily: "'SF Mono', 'Fira Code', 'Consolas', monospace", fontSize: '11px', fontWeight: 500, color: '#1e293b', whiteSpace: 'normal', overflowWrap: 'break-word' }}>{line.partNum}</td>
                    <td style={{ padding: '7px 10px', verticalAlign: 'middle', color: '#2563eb', fontWeight: 500 }}>{getDeliveryDate(item) ? formatDate(getDeliveryDate(item)) : '-'}</td>
                    <td style={{ padding: '7px 10px', textAlign: 'right', verticalAlign: 'middle', fontWeight: 600, color: '#0f172a' }}>{Number(item.PORel_XRelQty || 0).toLocaleString()}</td>
                    <td style={{ padding: '7px 10px', textAlign: 'right', verticalAlign: 'middle', fontWeight: 600, color: '#10b981' }}>{Number(item.Calculated_ReceivedQty || item.RcvDtl_OurQty || 0).toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )

  return (
    <>
      {showHeader && (
        <div style={{ background: 'linear-gradient(135deg,#1a5fa8 0%,#1e7ac4 100%)', padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1 }}>
            <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: 'rgba(255,255,255,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="5" height="5" rx="1" fill="white" opacity="0.9"/><rect x="9" y="2" width="5" height="5" rx="1" fill="white" opacity="0.9"/><rect x="2" y="9" width="5" height="5" rx="1" fill="white" opacity="0.9"/><rect x="9" y="9" width="5" height="5" rx="1" fill="white" opacity="0.5"/></svg>
            </div>
            <div>
              <div style={{ color: '#fff', fontWeight: 500, fontSize: '15px', lineHeight: 1.2 }}>PO Status - {poNum} {gref !== '-' && <span style={{ background: '#0d6efd', color: '#fff', padding: '2px 6px', borderRadius: '12px', fontSize: '9px', fontWeight: 600 }}>G/REF {gref}</span>}</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {onExport && (
              <button
                onClick={onExport}
                style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px', background: 'rgba(255,255,255,0.18)', border: '1px solid rgba(255,255,255,0.3)', borderRadius: '6px', color: '#fff', fontSize: '12px', fontWeight: 500, cursor: pdfLoading ? 'wait' : 'pointer', opacity: pdfLoading ? 0.6 : 1 }}
              >
                {pdfLoading ? (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{ animation: 'spin 1s linear infinite' }}>
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.25" />
                    <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                ) : (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>
                )}
                {pdfLoading ? 'Generating...' : 'View PDF'}
              </button>
            )}
            {onClose && (
              <button
                onClick={onClose}
                style={{ width: '28px', height: '28px', borderRadius: '50%', border: '1.5px solid rgba(255,255,255,0.35)', background: 'rgba(255,255,255,0.12)', color: '#fff', fontSize: '16px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, lineHeight: 1 }}
              >×</button>
            )}
          </div>
        </div>
      )}
      {renderContent()}
    </>
  )
}

function App() {
  const [allData, setAllData] = useState<DataRecord[]>([])
  const [currentPage, setCurrentPage] = useState<Page>('postatus')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [globalSearch, setGlobalSearch] = useState('')
  const [globalSearchInput, setGlobalSearchInput] = useState('')

  useEffect(() => {
    const handler = setTimeout(() => {
      setGlobalSearch(globalSearchInput)
    }, 300)
    return () => clearTimeout(handler)
  }, [globalSearchInput])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [statusState, setStatusState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [refreshing, setRefreshing] = useState(false)
  const [modalData, setModalData] = useState<DataRecord | null>(null)
  const [pdfLoading, setPdfLoading] = useState(false)
  const [calendarDate, setCalendarDate] = useState(new Date())
  const [companyFilter, setCompanyFilter] = useState('ALL')
  const [plantFilter, setPlantFilter] = useState('ALL')
  const [classIdFilter, setClassIdFilter] = useState('ALL')
  const [selectedDayEvents, setSelectedDayEvents] = useState<any[]>([])
  const [showDayModal, setShowDayModal] = useState(false)
  const [selectedDayLabel, setSelectedDayLabel] = useState('')
  const [tablePage, setTablePage] = useState(1)
  const [pageSize, setPageSize] = useState(50)
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>({})
  const [deliveryColumnFilters, setDeliveryColumnFilters] = useState<Record<string, string>>({})
  const [deliveryFilter, setDeliveryFilter] = useState<'all' | 'today' | 'week' | 'month'>('today')
  const [deliveryView, setDeliveryView] = useState<'kanban' | 'list'>('kanban')
  const [deliveryExportGroup, setDeliveryExportGroup] = useState<any>(null)
  const [orderDateFrom, setOrderDateFrom] = useState('')
  const [orderDateTo, setOrderDateTo] = useState('')
  const [deliveryDateFrom, setDeliveryDateFrom] = useState('')
  const [deliveryDateTo, setDeliveryDateTo] = useState('')
  const [orderDatePreset, setOrderDatePreset] = useState('all')
  const [deliveryDatePreset, setDeliveryDatePreset] = useState('all')
  const [showDatePicker, setShowDatePicker] = useState(false)
  const [datePickerTab, setDatePickerTab] = useState<'order' | 'delivery'>('order')
  const [tempDateRanges, setTempDateRanges] = useState<{ order: { from: string; to: string }; delivery: { from: string; to: string } }>({ order: { from: '', to: '' }, delivery: { from: '', to: '' } })
  const [pickerFromMonth, setPickerFromMonth] = useState(new Date())
  const [pickerToMonth, setPickerToMonth] = useState(() => { const d = new Date(); d.setMonth(d.getMonth() + 1); return d })
  const localDateStr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const computeDateRange = (preset: string) => {
    const today = new Date(); today.setHours(0,0,0,0)
    const fmt = localDateStr
    switch (preset) {
      case 'today': return { from: fmt(today), to: fmt(today) }
      case 'yesterday': {
        const y = new Date(today); y.setDate(y.getDate() - 1)
        return { from: fmt(y), to: fmt(y) }
      }
      case 'thisweek': {
        const start = new Date(today); start.setDate(today.getDate() - today.getDay())
        return { from: fmt(start), to: fmt(today) }
      }
      case 'lastweek': {
        const end = new Date(today); end.setDate(today.getDate() - today.getDay() - 1)
        const start = new Date(end); start.setDate(end.getDate() - 6)
        return { from: fmt(start), to: fmt(end) }
      }
      case 'thismonth': {
        const start = new Date(today.getFullYear(), today.getMonth(), 1)
        return { from: fmt(start), to: fmt(today) }
      }
      case 'lastmonth': {
        const start = new Date(today.getFullYear(), today.getMonth() - 1, 1)
        const end = new Date(today.getFullYear(), today.getMonth(), 0)
        return { from: fmt(start), to: fmt(end) }
      }
      case 'thisquarter': {
        const q = Math.floor(today.getMonth() / 3) * 3
        const start = new Date(today.getFullYear(), q, 1)
        return { from: fmt(start), to: fmt(today) }
      }
      case 'thisyear': {
        const start = new Date(today.getFullYear(), 0, 1)
        return { from: fmt(start), to: fmt(today) }
      }
      default: return { from: '', to: '' }
    }
  }

  const handlePresetChange = (type: 'order' | 'delivery', preset: string) => {
    if (preset === 'custom') {
      if (type === 'order') setOrderDatePreset('custom')
      else setDeliveryDatePreset('custom')
      return
    }
    const range = computeDateRange(preset)
    if (type === 'order') {
      setOrderDatePreset(preset)
      setOrderDateFrom(range.from)
      setOrderDateTo(range.to)
    } else {
      setDeliveryDatePreset(preset)
      setDeliveryDateFrom(range.from)
      setDeliveryDateTo(range.to)
    }
  }

  const computePickerPreset = (preset: string) => {
    const today = new Date(); today.setHours(0,0,0,0)
    const fmt = localDateStr
    switch (preset) {
      case 'today': return { from: fmt(today), to: fmt(today) }
      case 'last3': { const s = new Date(today); s.setDate(s.getDate() - 3); return { from: fmt(s), to: fmt(today) } }
      case 'last7': { const s = new Date(today); s.setDate(s.getDate() - 7); return { from: fmt(s), to: fmt(today) } }
      case 'last30': { const s = new Date(today); s.setDate(s.getDate() - 30); return { from: fmt(s), to: fmt(today) } }
      case 'last3m': { const s = new Date(today); s.setMonth(s.getMonth() - 3); return { from: fmt(s), to: fmt(today) } }
      case 'last6m': { const s = new Date(today); s.setMonth(s.getMonth() - 6); return { from: fmt(s), to: fmt(today) } }
      case 'last1y': { const s = new Date(today); s.setFullYear(s.getFullYear() - 1); return { from: fmt(s), to: fmt(today) } }
      default: return { from: '', to: '' }
    }
  }

  const openDatePicker = (tab: 'order' | 'delivery') => {
    setDatePickerTab(tab)
    setTempDateRanges({
      order: { from: orderDateFrom, to: orderDateTo },
      delivery: { from: deliveryDateFrom, to: deliveryDateTo }
    })
    setShowDatePicker(true)
  }

  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  const formatDisplayDate = (d: string) => {
    if (!d) return ''
    const date = new Date(d + 'T00:00:00')
    return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`
  }

  const isInRange = (date: Date, from: string, to: string) => {
    if (!from || !to) return false
    const s = new Date(from + 'T00:00:00')
    const e = new Date(to + 'T00:00:00')
    return date >= s && date <= e
  }

  const [showDeliveryFilters, setShowDeliveryFilters] = useState(true)
const [showColumnFilters, setShowColumnFilters] = useState(true)

  const [poStatusLimits, setPoStatusLimits] = useState({
    overdue: 15,
    inProgress: 15,
    completed: 15
  })

  const [deliveryStatusLimits, setDeliveryStatusLimits] = useState({
    overdue: 20,
    expected: 20,
    received: 20
  })

  const [poMultiSelectMode, setPoMultiSelectMode] = useState(false)
  const [selectedPoNums, setSelectedPoNums] = useState<Set<string>>(new Set())
  const poExportRefs = useRef<Map<string, HTMLDivElement | null>>(new Map())

  useEffect(() => {
    setPoStatusLimits({ overdue: 15, inProgress: 15, completed: 15 })
    setDeliveryStatusLimits({ overdue: 20, expected: 20, received: 20 })
    setSelectedPoNums(new Set())
  }, [companyFilter, plantFilter, classIdFilter, globalSearch, deliveryFilter])


  const fetchData = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true)
      setError(null)
      setStatusState('loading')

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
      const data = json.value || []

      if (!data.length) {
        setError('No records found.')
        setStatusState('error')

        return
      }

      setAllData(data)
      setStatusState('ok')

    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error'
      setError(msg)
      setStatusState('error')

    } finally {
      if (!silent) {
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])





  const keys = useMemo(() => {
    if (!allData.length) return []
    const allKeys = new Set<string>()
    allData.forEach(item => {
      Object.keys(item).forEach(k => allKeys.add(k))
    })
    const allPossibleKeys = Array.from(allKeys)

    const rcvKeys = allPossibleKeys.filter(k => k.startsWith('RcvDtl_'))
    const otherKeys = allPossibleKeys.filter(k => !k.startsWith('RcvDtl_'))

    return [...otherKeys, ...rcvKeys]
  }, [allData])

  const companies = useMemo(() => {
    const set = new Set<string>()
    allData.forEach(item => {
      const c = (item.PORel_Company || item.PODetail1_Company || 'Unknown') as string
      set.add(c)
    })
    return Array.from(set).sort()
  }, [allData])

  const plants = useMemo(() => {
    const set = new Set<string>()
    allData.forEach(item => {
      const p = (item.PORel_Plant || 'Unknown') as string
      set.add(p)
    })
    return Array.from(set).sort()
  }, [allData])

  const classIds = useMemo(() => {
    const set = new Set<string>()
    allData.forEach(item => {
      const c = ((item as any)['Part1_ClassID'] || (item as any)['PODetail_Part1_ClassID'] || item.PODetail_ClassID || item.PODetail1_ClassID || '') as string
      if (c) set.add(c)
    })
    return Array.from(set).sort()
  }, [allData])

  const filteredData = useMemo(() => {
    let data = allData
    
    if (companyFilter !== 'ALL') {
      data = data.filter(item => (item.PORel_Company || item.PODetail1_Company) === companyFilter)
    }

    if (plantFilter !== 'ALL') {
      data = data.filter(item => item.PORel_Plant === plantFilter)
    }

    if (classIdFilter !== 'ALL') {
      data = data.filter(item => {
        const itemClassId = (item as any)['Part1_ClassID'] || (item as any)['PODetail_Part1_ClassID'] || item.PODetail_ClassID || item.PODetail1_ClassID || ''
        return itemClassId === classIdFilter
      })
    }

    if (globalSearch) {
      const search = globalSearch.toLowerCase()
      data = data.filter(item => 
        Object.values(item).some(val => String(val ?? '').toLowerCase().includes(search))
      )
    }

    if (Object.keys(columnFilters).length > 0) {
      data = data.filter(item => {
        return Object.entries(columnFilters).every(([key, value]) => {
          if (!value) return true
          return String(item[key] ?? '').toLowerCase().includes(value.toLowerCase())
        })
      })
    }

    return data
  }, [allData, companyFilter, plantFilter, classIdFilter, globalSearch, columnFilters])

  const paginatedData = useMemo(() => {
    const start = (tablePage - 1) * pageSize
    return filteredData.slice(start, start + pageSize)
  }, [filteredData, tablePage, pageSize])

  const totalPages = Math.ceil(filteredData.length / pageSize)

  const deliveryDataMemo = useMemo(() => {
    const now = new Date()
    const todayRef = new Date()
    todayRef.setHours(0,0,0,0)

    const weekStart = new Date(todayRef)
    weekStart.setDate(todayRef.getDate() - todayRef.getDay())
    const weekEnd = new Date(weekStart)
    weekEnd.setDate(weekStart.getDate() + 6)

    const allDeliveryData = allData.filter(item => {
      if (companyFilter !== 'ALL') {
        const itemCompany = item.PORel_Company || item.PODetail1_Company
        if (itemCompany !== companyFilter) return false
      }
      if (plantFilter !== 'ALL') {
        if (item.PORel_Plant !== plantFilter) return false
      }
      if (classIdFilter !== 'ALL') {
        const itemClassId = (item as any)['Part1_ClassID'] || (item as any)['PODetail_Part1_ClassID'] || item.PODetail_ClassID || item.PODetail1_ClassID || ''
        if (itemClassId !== classIdFilter) return false
      }
      if (globalSearch) {
        const q = globalSearch.toLowerCase()
        const match = Object.values(item).some(v => String(v ?? '').toLowerCase().includes(q))
        if (!match) return false
      }
      return true
    })

    const categorizedData = allDeliveryData.map(item => {
      const isReceived = item.RcvDtl_Received === true || item.RcvDtl_Received === 'true' || !!item.Calculated_ReceiptDateMax
      const dueDateStr = getDeliveryDate(item)
      const dueDate = dueDateStr ? new Date(dueDateStr) : null
      
      let status: 'Received' | 'Overdue' | 'Pending' = 'Pending'
      if (isReceived) status = 'Received'
      else if (dueDate && dueDate < todayRef) status = 'Overdue'
      
      return { item, status }
    })

    const overdue = categorizedData.filter(d => d.status === 'Overdue').map(d => d.item)

    const todayPending = categorizedData.filter(d => d.status === 'Pending').filter(d => {
      const dueDateStr = getDeliveryDate(d.item)
      if (!dueDateStr) return false
      const dueDate = new Date(dueDateStr)
      if (isNaN(dueDate.getTime())) return false
      
      if (deliveryFilter === 'today') {
        return dueDate.toDateString() === todayRef.toDateString()
      } else if (deliveryFilter === 'week') {
        return dueDate >= weekStart && dueDate <= weekEnd
      } else if (deliveryFilter === 'month') {
        return dueDate.getMonth() === now.getMonth() && dueDate.getFullYear() === now.getFullYear()
      }
      return true
    }).map(d => d.item)

    const received = categorizedData.filter(d => d.status === 'Received').filter(d => {
      const receiptDateStr = d.item.Calculated_ReceiptDateMax as string
      if (!receiptDateStr) {
        return deliveryFilter === 'all'
      }
      
      const receiptDate = new Date(receiptDateStr)
      if (isNaN(receiptDate.getTime())) return deliveryFilter === 'all'

      if (deliveryFilter === 'today') {
        return receiptDate.toDateString() === todayRef.toDateString()
      } else if (deliveryFilter === 'week') {
        return receiptDate >= weekStart && receiptDate <= weekEnd
      } else if (deliveryFilter === 'month') {
        return receiptDate.getMonth() === now.getMonth() && receiptDate.getFullYear() === now.getFullYear()
      }
      return true
    }).map(d => d.item)

    let filtered = [...overdue, ...todayPending, ...received]
    
    if (Object.keys(deliveryColumnFilters).length > 0) {
      filtered = filtered.filter(item => {
        return Object.entries(deliveryColumnFilters).every(([key, value]) => {
          if (!value) return true;
          const q = value.toLowerCase();
          
          if (key === 'company') {
            const company = (item.PORel_Company || item.PODetail1_Company || '').toLowerCase();
            return company.includes(q);
          }
          if (key === 'plant') {
             return (item.PORel_Plant || '').toLowerCase().includes(q);
          }
          if (key === 'ponum') {
            const ponum = String(item.PODetail_PONUM || item.PODetail1_PONUM || '').toLowerCase();
            return ponum.includes(q);
          }
          if (key === 'linerelease') {
             const poLine = item.PODetail_POLine || item.PODetail1_POLine || item.PODetail_LineNum || item.PORel_LineNum || ''
             const relNum = item.PORel_PORelNum || ''
             const combined = `#${String(poLine).padStart(2, '0')}-${String(relNum).padStart(2, '0')}`.toLowerCase();
             return combined.includes(q);
          }
          if (key === 'partnum') {
             return (item.PODetail_PartNum || item.PODetail1_PartNum || '').toLowerCase().includes(q);
          }
          if (key === 'classid') {
             const classId = (item as any)['Part1_ClassID'] || (item as any)['PODetail_Part1_ClassID'] || item.PODetail_ClassID || item.PODetail1_ClassID || ''
             return String(classId).toLowerCase().includes(q);
          }
          if (key === 'version') {
             const version = item.Calculated_ConverRev || item.PODetail_RevisionNum || item.PODetail1_RevisionNum || ''
             return String(version).toLowerCase().includes(q);
          }
          if (key === 'duedate') {
             return formatDate(getDeliveryDate(item)).toLowerCase().includes(q);
          }
          if (key === 'supplier') {
             const supplier = String(item.Vendor_Name || item.VendorName || item.VendorNum || '').toLowerCase();
             return supplier.includes(q);
          }
          if (key === 'gref') {
             return (item.PODetail1_FS_GRef_c || '').toLowerCase().includes(q);
          }
          if (key === 'qty') {
             const qty = Number(item.PORel_XRelQty || 0)
             const rcvQty = Number(item.Calculated_ReceivedQty || item.RcvDtl_OurQty || 0)
             const combined = `${rcvQty} / ${qty}`.toLowerCase();
             return combined.includes(q);
          }
          if (key === 'status') {
             const isReceived = item.RcvDtl_Received === true || item.RcvDtl_Received === 'true'
             const dueDateStr = getDeliveryDate(item)
             const dueDateObj = dueDateStr ? new Date(dueDateStr) : null
             let status = 'Expected Deliveries'
             if (isReceived) status = 'Received'
             else if (dueDateObj && dueDateObj < todayRef) status = 'Overdue'
             return status.toLowerCase().includes(q);
          }
          return true;
        });
      });
    }

    const totalPages = Math.ceil(filtered.length / pageSize)

    return {
      overdueDeliveries: overdue,
      todayPendingDeliveries: todayPending,
      receivedDeliveries: received,
      filteredDeliveryData: filtered,
      deliveryTotalPages: totalPages
    }
  }, [allData, companyFilter, plantFilter, classIdFilter, globalSearch, deliveryFilter, deliveryColumnFilters, pageSize])

  const groupedKanbanDataMemo = useMemo(() => {
    const groupItems = (items: any[]) => {
      const grouped: Record<string, any[]> = {}
      items.forEach((item: any) => {
        const vendor = item.Vendor_Name || 'Unknown'
        if (!grouped[vendor]) grouped[vendor] = []
        grouped[vendor].push(item)
      })
      return Object.entries(grouped).sort((a, b) => a[0].localeCompare(b[0]))
    }

    const slicedOverdue = deliveryDataMemo.overdueDeliveries.slice(0, deliveryStatusLimits.overdue)
    const slicedExpected = deliveryDataMemo.todayPendingDeliveries.slice(0, deliveryStatusLimits.expected)
    const slicedReceived = deliveryDataMemo.receivedDeliveries.slice(0, deliveryStatusLimits.received)

    return {
      overdueGrouped: groupItems(slicedOverdue),
      todayPendingGrouped: groupItems(slicedExpected),
      receivedGrouped: groupItems(slicedReceived),
    }
  }, [deliveryDataMemo, deliveryStatusLimits])

  const poStatusGroupsMemo = useMemo(() => {
    const now = new Date()
    now.setHours(0, 0, 0, 0)

    const poStatusData = allData.filter(item => {
      if (companyFilter !== 'ALL') {
        const itemCompany = item.PORel_Company || item.PODetail1_Company
        if (itemCompany !== companyFilter) return false
      }
      if (plantFilter !== 'ALL') {
        if (item.PORel_Plant !== plantFilter) return false
      }
      if (classIdFilter !== 'ALL') {
        const itemClassId = (item as any)['Part1_ClassID'] || (item as any)['PODetail_Part1_ClassID'] || item.PODetail_ClassID || item.PODetail1_ClassID || ''
        if (itemClassId !== classIdFilter) return false
      }
      if (globalSearch) {
        const q = globalSearch.toLowerCase()
        const match = Object.values(item).some(v => String(v ?? '').toLowerCase().includes(q))
        if (!match) return false
      }
      if (orderDateFrom) {
        const od = item.POHeader_OrderDate
        if (!od || (od as string).slice(0, 10) < orderDateFrom) return false
      }
      if (orderDateTo) {
        const od = item.POHeader_OrderDate
        if (!od || (od as string).slice(0, 10) > orderDateTo) return false
      }
      if (deliveryDateFrom) {
        const dd = getDeliveryDate(item)
        if (!dd || dd.slice(0, 10) < deliveryDateFrom) return false
      }
      if (deliveryDateTo) {
        const dd = getDeliveryDate(item)
        if (!dd || dd.slice(0, 10) > deliveryDateTo) return false
      }
      return true
    })

    const poGroups = new Map<string, {
      groupKey: string
      poNum: string
      company: string
      plant: string
      vendor: string
      gref: string
      orderDate: string
      deliveryDate: string
      lines: Map<string, {
        poLine: string
        partNum: string
        totalQty: number
        receivedQty: number
        unit: string
        items: any[]
      }>
      totalOrderedQty: number
      totalReceivedQty: number
      isCompleted: boolean
      isOverdue: boolean
      noted: string
    }>()

    poStatusData.forEach(item => {
      const poNum = item.PODetail_PONUM || item.PODetail1_PONUM
      const poLine = item.PODetail_POLine || item.PODetail1_POLine
      if (!poNum || !poLine) return

      const itemGref = item.PODetail1_FS_GRef_c || item.PODetail_FS_GRef_c || ''
      const groupKey = `${poNum}|${itemGref}`

      if (!poGroups.has(groupKey)) {
        poGroups.set(groupKey, {
          groupKey,
          poNum,
          company: item.PORel_Company || item.PODetail1_Company || 'N/A',
          plant: item.PORel_Plant || 'N/A',
          vendor: item.Vendor_Name || 'N/A',
          gref: itemGref,
          orderDate: item.POHeader_OrderDate ? new Date(item.POHeader_OrderDate).toLocaleDateString('en-GB') : 'N/A',
          deliveryDate: '',
          lines: new Map(),
          totalOrderedQty: 0,
          totalReceivedQty: 0,
          isCompleted: true,
          isOverdue: false,
          noted: (item.POHeader_CommentText || '') as string
        })
      }

      const group = poGroups.get(groupKey)!
      group.totalOrderedQty += Number(item.PORel_XRelQty) || 0
      group.totalReceivedQty += Number(item.Calculated_ReceivedQty) || Number(item.RcvDtl_OurQty) || 0

      const itemDueDate = item.PORel_DueDate || item.PORel_PromiseDt || ''
      if (itemDueDate) {
        const newDate = new Date(itemDueDate)
        if (!group.deliveryDate || newDate > new Date(group.deliveryDate)) {
          group.deliveryDate = newDate.toLocaleDateString('en-GB')
        }
      }

      if (!group.noted && item.POHeader_CommentText) {
        group.noted = item.POHeader_CommentText as string
      }

      if (!group.lines.has(poLine)) {
        group.lines.set(poLine, {
          poLine,
          partNum: item.PODetail_PartNum || item.PODetail1_PartNum || 'N/A',
          totalQty: 0,
          receivedQty: 0,
          unit: item.PODetail1_IUM || item.PODetail_IUM || '',
          items: []
        })
      }

      const lineGroup = group.lines.get(poLine)!
      lineGroup.totalQty += Number(item.PORel_XRelQty) || 0
      lineGroup.receivedQty += Number(item.Calculated_ReceivedQty) || Number(item.RcvDtl_OurQty) || 0
      lineGroup.items.push(item)

      const isReceived = item.RcvDtl_Received === true || item.RcvDtl_Received === 'true'
      if (!isReceived) group.isCompleted = false

      const dueDateStr = getDeliveryDate(item)
      if (dueDateStr) {
        const dueDate = new Date(dueDateStr)
        dueDate.setHours(0, 0, 0, 0)
        if (dueDate < now && !isReceived) group.isOverdue = true
      }
    })

    const overduePOs: any[] = []
    const inProgressPOs: any[] = []
    const completedPOs: any[] = []

    poGroups.forEach(group => {
      const poPercentage = group.totalOrderedQty > 0 ? Math.min(Math.round((group.totalReceivedQty / group.totalOrderedQty) * 100), 100) : 0
      if (poPercentage >= 100) {
        completedPOs.push(group)
      } else if (group.isOverdue) {
        overduePOs.push(group)
      } else {
        inProgressPOs.push(group)
      }
    })

    return { poGroups, overduePOs, inProgressPOs, completedPOs }
  }, [allData, companyFilter, plantFilter, classIdFilter, globalSearch, orderDateFrom, orderDateTo, deliveryDateFrom, deliveryDateTo])

  useEffect(() => {
    setTablePage(1)
  }, [companyFilter, plantFilter, globalSearch, columnFilters, deliveryColumnFilters])

  const handleManualRefresh = () => {
    setRefreshing(true)
    fetchData(true).finally(() => setRefreshing(false))
  }

  const renderDashboardTable = (data: any[], title: string, icon: string, emptyMsg: string, colorClass: string = '') => (
    <div className="panel-card" style={{ marginBottom: '24px' }}>
      <div className="panel-header">
        <div className="panel-title"><i className={`fas ${icon}`}></i> {title}</div>
        <span className={`filter-label ${colorClass}`}>{data.length} records</span>
      </div>
      <div className="table-wrapper" style={{ maxHeight: '350px' }}>
        {data.length === 0 ? (
          <div style={{ padding: '60px', textAlign: 'center', color: '#7f96ab' }}>
            <i className="fas fa-check-circle" style={{ marginBottom: '12px', fontSize: '2rem', opacity: 0.3, color: 'var(--accent-green)' }}></i>
            <div>{emptyMsg}</div>
          </div>
        ) : (
          <table className="mini-table">
            <thead>
              <tr>
                <th>PO-Line</th>
                <th>Vendor</th>
                <th>Part Number</th>
                <th>Supplier</th>
                <th>Plant</th>
                <th>Qty (Rec / Ord)</th>
                <th>{title.includes('Received Today') ? 'Receipt Date' : 'Delivery Date'}</th>
                <th>{title.includes('Overdue') ? 'Delay' : 'Status'}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row, i) => {
                const isDelayedTable = title.includes('Delayed');
                let delayDays = 0;
                const dueDateStr = getDeliveryDate(row);
                if (isDelayedTable && dueDateStr) {
                  const dd = new Date(dueDateStr);
                  const today = new Date();
                  today.setHours(0,0,0,0);
                  delayDays = Math.max(0, Math.floor((today.getTime() - dd.getTime()) / (1000 * 60 * 60 * 24)));
                }

                const recQty = Number(row.Calculated_ReceivedQty || row.RcvDtl_OurQty || 0);
                const ordQty = Number(row.PORel_XRelQty || 0);

                let timingLabel = 'RECEIVED';
                let timingClass = 'received';
                
                if (title.includes('Received Today') && dueDateStr && row.RcvDtl_ReceiptDate) {
                  const dd = new Date(dueDateStr);
                  const rd = new Date(row.RcvDtl_ReceiptDate as string);
                  dd.setHours(0,0,0,0);
                  rd.setHours(0,0,0,0);
                  
                  if (rd.getTime() > dd.getTime()) {
                    timingLabel = 'OVERDUE';
                    timingClass = 'overdue-rec';
                  } else if (rd.getTime() < dd.getTime()) {
                    timingLabel = 'ADVANCE';
                    timingClass = 'advance-rec';
                  } else {
                    timingLabel = 'ON-TIME';
                    timingClass = 'ontime-rec';
                  }
                }

                return (
                  <tr key={i} onClick={() => setModalData(row)} style={{ cursor: 'pointer' }}>
                    <td>
                      <strong>{row.PODetail_PONUM || row.PODetail1_PONUM}</strong>-{row.PODetail_POLine || row.PODetail1_POLine}
                      {row.PODetail1_FS_GRef_c && (
                        <span style={{ background: '#0d6efd', color: '#fff', padding: '2px 6px', borderRadius: '12px', fontSize: '9px', fontWeight: 600, marginLeft: '6px' }}>G/REF {row.PODetail1_FS_GRef_c}</span>
                      )}
                    </td>
                    <td><div className="text-truncate" style={{ margin: '0 auto', maxWidth: '100px' }} title={row.Vendor_Name}>{row.Vendor_Name || 'N/A'}</div></td>
                    <td><div className="text-truncate" style={{ margin: '0 auto', maxWidth: '120px' }}>{row.PODetail_PartNum || row.PODetail1_PartNum}</div></td>
                    <td>{row.PODetail1_Company || 'N/A'}</td>
                    <td>{row.PORel_Plant || 'N/A'}</td>
                    <td>
                      <span style={{ fontWeight: 600 }}>{recQty}</span>
                      <span style={{ margin: '0 4px', opacity: 0.5 }}>/</span>
                      <span>{ordQty}</span>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6, marginLeft: '4px' }}>
                        ({row.PODetail1_IUM || row.PODetail_IUM || 'N/A'})
                      </span>
                    </td>
                    <td>{title.includes('Received Today') ? formatDate(row.RcvDtl_ReceiptDate) : formatDate(getDeliveryDate(row))}</td>
                    {isDelayedTable ? (
                      <td>
                        <span className="badge-delay">
                          {delayDays} days
                        </span>
                      </td>
                    ) : (
                      <td>
                        {(row.RcvDtl_Received === true || row.RcvDtl_Received === 'true' || !!row.Calculated_ReceiptDateMax) ? (
                          <span className={`badge-status ${timingClass}`}>{timingLabel}</span>
                        ) : (
                          <span className="badge-status pending">PENDING</span>
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )

  const renderDashboard = () => {
    const now = new Date()
    const todayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`
    
    let monthDeliverys = 0
    let receivedTodayCount = 0
    const todayDeliveries: any[] = []
    const overdueDeliveries: any[] = []
    const receivedTodayDeliveries: any[] = []
    const todayRef = new Date()
    todayRef.setHours(0,0,0,0)

    filteredData.forEach(item => {
      const dueDateStr = getDeliveryDate(item)
      if (!dueDateStr) return

      const d = new Date(dueDateStr)
      const dk = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
      const receivedQty = parseFloat(String(item.RcvDtl_OurQty || 0)) || 0
      
      const isReceived = (item.RcvDtl_Received === true || item.RcvDtl_Received === 'true' || !!item.Calculated_ReceiptDateMax)

      if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) {
        monthDeliverys++
      }

      const receiptDateStr = item.Calculated_ReceiptDateMax as string || item.RcvDtl_ReceiptDate as string;
      let rdk = '';
      if (receiptDateStr) {
        const rd = new Date(receiptDateStr);
        rdk = `${rd.getFullYear()}-${rd.getMonth() + 1}-${rd.getDate()}`;
      }

      if (dk === todayKey) {
        todayDeliveries.push(item)
      }

      if (rdk === todayKey && isReceived) {
        receivedTodayCount++
        receivedTodayDeliveries.push(item)
      }

      if (d < todayRef && !isReceived) {
        overdueDeliveries.push(item)
      }
    })

    return (
      <div className="view active">
        <div className="stats-grid">
          <div className="stat-card red">
            <div className="stat-inner">
              <div className="stat-left">
                <div className="stat-label">Delayed</div>
                <div className="stat-number">{overdueDeliveries.length}</div>
                <div className="stat-sub">Late & Unreceived</div>
              </div>
              <div className="stat-icon"><i className="fas fa-exclamation-triangle"></i></div>
            </div>
            <div className="stat-bar"></div>
          </div>
          <div className="stat-card blue">
            <div className="stat-inner">
              <div className="stat-left">
                <div className="stat-label">Today's Total</div>
                <div className="stat-number">{todayDeliveries.length}</div>
                <div className="stat-sub">Due on {now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</div>
              </div>
              <div className="stat-icon"><i className="fas fa-truck"></i></div>
            </div>
            <div className="stat-bar"></div>
          </div>
          <div className="stat-card green">
            <div className="stat-inner">
              <div className="stat-left">
                <div className="stat-label">Received</div>
                <div className="stat-number">{receivedTodayCount}</div>
                <div className="stat-sub">Fully complete</div>
              </div>
              <div className="stat-icon"><i className="fas fa-check-double"></i></div>
            </div>
            <div className="stat-bar"></div>
          </div>
          <div className="stat-card teal">
            <div className="stat-inner">
              <div className="stat-left">
                <div className="stat-label">Month Deliverys</div>
                <div className="stat-number">{monthDeliverys.toLocaleString()}</div>
                <div className="stat-sub">Planned lines</div>
              </div>
              <div className="stat-icon"><i className="fas fa-calendar-check"></i></div>
            </div>
            <div className="stat-bar"></div>
          </div>
        </div>

        <div className="dashboard-content-grid">
          {renderDashboardTable(overdueDeliveries, 'Overdue Delivery', 'fa-exclamation-circle', 'Great! No overdue deliveries found.', 'text-red')}
          {renderDashboardTable(todayDeliveries, "Today's Schedule", 'fa-clock', 'No deliveries scheduled for today.', 'text-blue')}
        </div>

        <div className="dashboard-content-grid" style={{ marginTop: '0' }}>
          {renderDashboardTable(receivedTodayDeliveries, 'Received', 'fa-check-double', 'No shipments received yet.', 'text-green')}
        </div>

        <div className="debug-bar">
          <i className="fas fa-info-circle"></i> Active filter: {companyFilter} · Records: {filteredData.length}
        </div>
      </div>
    )
  }

  const renderRecords = () => {
    return (
      <div className="view active">
        <div className="panel-card">
          <div className="panel-header">
            <div className="panel-title"><i className="fas fa-table-list"></i> Delivery Records</div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button
                className="pg-btn"
                style={{ fontSize: '11px', padding: '4px 8px' }}
                onClick={() => {
                  setColumnFilters({})
                  setShowColumnFilters(prev => !prev)
                }}
              >
                <i className={`fas ${showColumnFilters ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                {showColumnFilters ? 'Hide Filters' : 'Show Filters'}
              </button>
              <span className="filter-label">{filteredData.length} rows</span>
            </div>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  {keys.map(k => (
                     <th key={k}>
                       <div className="th-inner">
                         <div className="th-title">{k}</div>
                         {showColumnFilters && (
                           <input 
                             type="text" 
                             className="filter-input-inline" 
                             placeholder="Filter..." 
                             value={columnFilters[k] || ''} 
                             onChange={(e) => setColumnFilters(prev => ({ ...prev, [k]: e.target.value }))}
                           />
                         )}
                       </div>
                     </th>
                   ))}
                </tr>
              </thead>
              <tbody>
                {paginatedData.map((row, i) => {
                  const dueDate = getDeliveryDate(row);
                  const receivedQty = parseFloat(String(row.RcvDtl_OurQty || 0)) || 0;
                  const today = new Date();
                  today.setHours(0,0,0,0);
                  const isDelayed = dueDate && (new Date(dueDate) < today) && receivedQty <= 0;

                  return (
                    <tr key={i} onClick={() => setModalData(row)}>
                      {keys.map(k => {
                        const val = row[k]
                        const col = headerMap[k] || k
                        const isDelayedCell = isDelayed && (k === 'PORel_DueDate' || k === 'RcvDtl_OurQty');
                        
                        if (boolCols.has(col)) {
                          const yes = val === true || val === 'true'
                          return (
                            <td key={k} className={isDelayedCell ? 'td-overdue' : ''}>
                              <span className={`badge-status ${yes ? 'badge-true' : 'badge-false'}`}>
                                {yes ? 'Yes' : 'No'}
                              </span>
                            </td>
                          )
                        }
return (
                           <td 
                             key={k} 
                             className={isDelayedCell ? 'td-overdue' : ''} 
                             title={String(val ?? '')}
                           >
                             {k === 'PORel_DueDate' || k === 'Calculated_ReceiptDate'
                               ? (() => {
                                   const dateVal = k === 'PORel_DueDate' ? getDeliveryDate(row) : (val as string);
                                   if (!dateVal) return '';
                                   const d = new Date(dateVal)
                                   return isNaN(d.getTime()) ? String(dateVal) : d.toISOString().split('T')[0]
                                 })()
                               : String(val ?? '')
                             }
                           </td>
                         )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          
          <div className="pagination-container">
            <div className="pagination-info">
              Showing <strong>{(tablePage - 1) * pageSize + 1}–{Math.min(tablePage * pageSize, filteredData.length)}</strong> of <strong>{filteredData.length}</strong>
            </div>
            <div className="pagination-controls">
              <button className="pg-btn" onClick={() => setTablePage(p => Math.max(1, p - 1))} disabled={tablePage === 1}>
                <i className="fas fa-chevron-left"></i>
              </button>
              
              {[...Array(Math.min(5, totalPages))].map((_, i) => {
                let p = tablePage
                if (totalPages <= 5) p = i + 1
                else if (tablePage <= 3) p = i + 1
                else if (tablePage >= totalPages - 2) p = totalPages - 4 + i
                else p = tablePage - 2 + i
                
                return (
                  <button 
                    key={p} 
                    className={`pg-btn ${tablePage === p ? 'active' : ''}`}
                    onClick={() => setTablePage(p)}
                  >
                    {p}
                  </button>
                )
              })}
              
              <button className="pg-btn" onClick={() => setTablePage(p => Math.min(totalPages, p + 1))} disabled={tablePage === totalPages}>
                <i className="fas fa-chevron-right"></i>
              </button>
              
              <select className="pg-select" value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))}>
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
                <option value={100}>100 / page</option>
              </select>
            </div>
          </div>
        </div>
        <div className="debug-bar" style={{ marginTop: '10px' }}>
          <i className="fas fa-bug"></i> Columns: {keys.join(', ')}
        </div>
      </div>
    )
  }

  const renderCalendar = (dataOverride?: any[]) => {
    const dataToUse = dataOverride || filteredData
    const year = calendarDate.getFullYear()
    const month = calendarDate.getMonth()
    const firstDay = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    
    const monthLabel = calendarDate.toLocaleString('en-US', { month: 'long', year: 'numeric' })
    const today = new Date()
    const todayKey = `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`

    const eventsMap = new Map<string, any[]>()
    dataToUse.forEach(item => {
      const dk = getDateKey(getDeliveryDate(item))
      if (dk) {
        if (!eventsMap.has(dk)) eventsMap.set(dk, [])
        
        const poNum = item.PODetail_PONUM || item.PODetail1_PONUM || ''
        const poLine = item.PODetail_POLine || item.PODetail1_POLine || ''
        const poRel = item.PORel_PORelNum || ''
        const partNum = item.PODetail_PartNum || item.PODetail1_PartNum || ''
        const rev = item.Calculated_ConverRev || item.PODetail_RevisionNum || item.PODetail1_RevisionNum || ''
        const qty = item.PORel_XRelQty || '0'
        const ium = item.PODetail1_IUM || ''
        const label = `${poNum}-${poLine}-${poRel} / ${partNum}${rev ? '-' + rev : ''} (${qty} ${ium})`
        
        const receivedQty = parseFloat(String(item.RcvDtl_OurQty || 0)) || 0;
        const dueDate = new Date(getDeliveryDate(item));
        const todayRef = new Date();
        todayRef.setHours(0,0,0,0);
        const isDelayed = dueDate < todayRef && receivedQty <= 0;
        
        const isReceived = (item.RcvDtl_Received === true || item.RcvDtl_Received === 'true' || !!item.Calculated_ReceiptDateMax);
        let eventStatus: 'overdue' | 'pending' | 'received' = 'pending'
        if (isDelayed) eventStatus = 'overdue'
        else if (isReceived) eventStatus = 'received'

        eventsMap.get(dk)?.push({
          label,
          full: item,
          isDelayed,
          eventStatus
        })
      }
    })

    const days: any[] = []
    for (let i = 0; i < firstDay; i++) days.push({ type: 'other' })
    for (let d = 1; d <= daysInMonth; d++) {
      const dk = `${year}-${month + 1}-${d}`
      days.push({ type: 'current', day: d, key: dk, events: eventsMap.get(dk) || [] })
    }
    const totalCells = Math.ceil(days.length / 7) * 7
    while (days.length < totalCells) days.push({ type: 'other' })

    return (
      <div className="view active">
        <div className="calendar-container">
          <div className="cal-header">
            <div className="cal-nav">
              <button onClick={() => setCalendarDate(new Date(year, month - 1, 1))}><i className="fas fa-chevron-left"></i></button>
              <button onClick={() => setCalendarDate(new Date(year, month + 1, 1))}><i className="fas fa-chevron-right"></i></button>
            </div>
            <div className="cal-month">{monthLabel}</div>
            <button className="btn-primary" style={{ background: '#4a6a85' }} onClick={() => setCalendarDate(new Date())}>Today</button>
          </div>
          <div className="cal-weekdays">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
              <div key={d} className="cal-weekday">{d}</div>
            ))}
          </div>
          <div className="cal-grid">
            {days.map((d, i) => (
              <div 
                key={i} 
                className={`cal-cell ${d.type === 'other' ? 'other-month' : ''} ${d.key === todayKey ? 'today-cell' : ''}`}
                onClick={() => {
                  if (d.events?.length > 0) {
                    setSelectedDayEvents(d.events)
                    setSelectedDayLabel(new Date(d.key).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }))
                    setShowDayModal(true)
                  }
                }}
              >
                {d.day && (
                  <>
                    <div className="day-number">{d.day}</div>
                    <div className="cal-events">
                      {d.events?.slice(0, 3).map((ev: any, j: number) => (
                        <div key={j} className={`cal-event ${ev.eventStatus}`} title={ev.label}>
                          {ev.label}
                        </div>
                      ))}
                      {d.events?.length > 3 && (
                        <div style={{ fontSize: '0.6rem', color: '#7f96ab', marginTop: '2px' }}>+{d.events.length - 3} more</div>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }


  const renderDelivery = () => {
    const { overdueDeliveries, todayPendingDeliveries, receivedDeliveries, filteredDeliveryData, deliveryTotalPages } = deliveryDataMemo;
    const todayRef = new Date();
    todayRef.setHours(0,0,0,0);

    const handleScroll = (limitKey: 'overdue' | 'expected' | 'received', totalCount: number) => (e: React.UIEvent<HTMLDivElement>) => {
      const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
      if (scrollHeight - scrollTop - clientHeight < 100) {
        setDeliveryStatusLimits(prev => {
          if (prev[limitKey] < totalCount) {
            return { ...prev, [limitKey]: prev[limitKey] + 20 };
          }
          return prev;
        });
      }
    };

    const visibleOverdue = groupedKanbanDataMemo?.overdueGrouped || [];
    const visibleExpected = groupedKanbanDataMemo?.todayPendingGrouped || [];
    const visibleReceived = groupedKanbanDataMemo?.receivedGrouped || [];

    return (
      <div className="view active">
        <div style={{ marginBottom: '16px', display: 'flex', gap: '12px', alignItems: 'center' }}>
          
          <div style={{ display: 'flex', gap: '4px', background: '#f0f0f0', padding: '4px', borderRadius: '8px', marginRight: 'auto' }}>
            <div 
              onClick={() => setDeliveryView('kanban')}
              style={{ 
                padding: '8px 16px', 
                borderRadius: '6px', 
                cursor: 'pointer',
                background: deliveryView === 'kanban' ? '#fff' : 'transparent',
                boxShadow: deliveryView === 'kanban' ? '0 2px 4px rgba(0,0,0,0.1)' : 'none',
                fontWeight: deliveryView === 'kanban' ? 600 : 400,
                fontSize: '13px',
                color: deliveryView === 'kanban' ? '#1a1a1a' : '#666'
              }}
            >
              <i className="fas fa-th-large" style={{ marginRight: '6px' }}></i>Kanban
            </div>
            <div 
              onClick={() => setDeliveryView('list')}
              style={{ 
                padding: '8px 16px', 
                borderRadius: '6px', 
                cursor: 'pointer',
                background: deliveryView === 'list' ? '#fff' : 'transparent',
                boxShadow: deliveryView === 'list' ? '0 2px 4px rgba(0,0,0,0.1)' : 'none',
                fontWeight: deliveryView === 'list' ? 600 : 400,
                fontSize: '13px',
                color: deliveryView === 'list' ? '#1a1a1a' : '#666'
              }}
            >
              <i className="fas fa-list" style={{ marginRight: '6px' }}></i>List
            </div>
          </div>

<div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {deliveryFilter === 'week' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#666', background: '#e8f4f8', padding: '3px 8px', borderRadius: '12px', fontWeight: 500 }}>
                  <i className="fas fa-calendar-alt" style={{ fontSize: '10px' }}></i>
                  {(() => {
                    const todayRef = new Date()
                    todayRef.setHours(0,0,0,0)
                    const weekStart = new Date(todayRef)
                    weekStart.setDate(todayRef.getDate() - todayRef.getDay())
                    const weekEnd = new Date(weekStart)
                    weekEnd.setDate(weekStart.getDate() + 6)
                    return `${weekStart.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} - ${weekEnd.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`
                  })()}
                </div>
              )}
              {deliveryFilter === 'month' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#666', background: '#e8f4f8', padding: '3px 8px', borderRadius: '12px', fontWeight: 500 }}>
                  <i className="fas fa-calendar-alt" style={{ fontSize: '10px' }}></i>
                  {new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
                </div>
              )}
              <div style={{ display: 'flex', gap: '4px', background: '#f0f0f0', padding: '4px', borderRadius: '8px' }}>
                {['all', 'today', 'week', 'month'].map(f => (
                  <div 
                    key={f}
                    onClick={() => { setDeliveryFilter(f as any); setTablePage(1) }}
                    style={{ 
                      padding: '6px 14px', 
                      borderRadius: '6px', 
                      cursor: 'pointer',
                      background: deliveryFilter === f ? '#0069A5' : 'transparent',
                      color: deliveryFilter === f ? '#fff' : '#666',
                      fontWeight: deliveryFilter === f ? 600 : 400,
                      fontSize: '12px',
                      textTransform: 'capitalize',
                    }}
                  >
                    {f}
                  </div>
                ))}
              </div>
            </div>
        </div>

        <div style={{ display: 'flex', gap: '16px', marginBottom: '20px' }}>
          <div style={{ flex: 1, background: '#fff', borderRadius: '12px', padding: '16px 20px', boxShadow: '0 2px 8px rgba(0,0,0,0.08)', borderLeft: '4px solid #ff4d6a', display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: '#ffe4e8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <i className="fas fa-exclamation-triangle" style={{ fontSize: '20px', color: '#ff4d6a' }}></i>
            </div>
            <div>
              <div style={{ fontSize: '12px', color: '#888', marginBottom: '2px' }}>Overdue</div>
              <div style={{ fontSize: '26px', fontWeight: 700, color: '#ff4d6a', lineHeight: 1 }}>{overdueDeliveries.length}</div>
              <div style={{ fontSize: '11px', color: '#aaa', marginTop: '2px' }}>Past delivery date</div>
            </div>
          </div>
          <div style={{ flex: 1, background: '#fff', borderRadius: '12px', padding: '16px 20px', boxShadow: '0 2px 8px rgba(0,0,0,0.08)', borderLeft: '4px solid #ffc107', display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: '#fff8e1', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <i className="fas fa-truck" style={{ fontSize: '20px', color: '#ffc107' }}></i>
            </div>
            <div>
              <div style={{ fontSize: '12px', color: '#888', marginBottom: '2px' }}>Expected Deliveries</div>
              <div style={{ fontSize: '26px', fontWeight: 700, color: '#1a1a1a', lineHeight: 1 }}>{todayPendingDeliveries.length}</div>
              <div style={{ fontSize: '11px', color: '#aaa', marginTop: '2px' }}>Awaiting receipt entry</div>
            </div>
          </div>
          <div style={{ flex: 1, background: '#fff', borderRadius: '12px', padding: '16px 20px', boxShadow: '0 2px 8px rgba(0,0,0,0.08)', borderLeft: '4px solid #28a745', display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: '#e6f9ed', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <i className="fas fa-check-circle" style={{ fontSize: '20px', color: '#28a745' }}></i>
            </div>
            <div>
              <div style={{ fontSize: '12px', color: '#888', marginBottom: '2px' }}>Received</div>
              <div style={{ fontSize: '26px', fontWeight: 700, color: '#28a745', lineHeight: 1 }}>{receivedDeliveries.length}</div>
            </div>
          </div>
        </div>

        {deliveryView === 'list' && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '12px' }}>
            <button
              onClick={() => {
                setDeliveryColumnFilters({})
                setShowDeliveryFilters(prev => !prev)
              }}
              style={{ padding: '8px 16px', background: showDeliveryFilters ? '#0069A5' : '#f0f0f0', color: showDeliveryFilters ? '#fff' : '#666', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px', marginRight: '8px' }}
              title={showDeliveryFilters ? "Hide Filters" : "Show Filters"}
            >
              <i className={`fas ${showDeliveryFilters ? 'fa-filter-circle-xmark' : 'fa-filter'}`}></i>
              {showDeliveryFilters ? "Hide Filters" : "Show Filters"}
            </button>
            <button
              onClick={() => {
                const data = filteredDeliveryData.map((item: any) => ({
                  Company: item.PORel_Company || item.PODetail1_Company || '',
                  Plant: item.PORel_Plant || '',
                  'PO Number': item.PODetail_PONUM || item.PODetail1_PONUM || '',
                  'Line/Release': `#${String(item.PODetail_POLine || item.PODetail1_POLine || '').padStart(2, '0')}-${String(item.PORel_PORelNum || '').padStart(2, '0')}`,
                  'Part Num': item.PODetail_PartNum || item.PODetail1_PartNum || '',
                  'ClassID': (item as any)['Part1_ClassID'] || (item as any)['PODetail_Part1_ClassID'] || item.PODetail_ClassID || item.PODetail1_ClassID || '',
                  Version: item.Calculated_ConverRev || item.PODetail_RevisionNum || item.PODetail1_RevisionNum || '',
                  'Delivery Date': formatDate(getDeliveryDate(item)),
                  Supplier: item.Vendor_Name || item.VendorName || item.VendorNum || '',
                  GRef: item.PODetail1_FS_GRef_c || item.PODetail_FS_GRef_c || '',
                  'Qty (Rec/Ord)': `${Number(item.RcvDtl_OurQty || 0).toLocaleString()} / ${Number(item.PORel_XRelQty || 0).toLocaleString()} ${item.PODetail1_IUM || item.PODetail_IUM || ''}`.trim(),
                  Status: item.RcvDtl_Received === true || item.RcvDtl_Received === 'true' ? 'Received' : (getDeliveryDate(item) && new Date(getDeliveryDate(item)) < new Date(new Date().setHours(0,0,0,0)) ? 'Overdue' : 'Pending')
                }))
                const csv = [
                  Object.keys(data[0] || {}).map(k => `"${k}"`).join(','),
                  ...data.map((row: any) => Object.values(row).map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
                ].join('\n')
                const blob = new Blob([csv], { type: 'text/csv' })
                const url = URL.createObjectURL(blob)
                const a = document.createElement('a')
                a.href = url
                a.download = `delivery_schedule_${new Date().toISOString().split('T')[0]}.csv`
                a.click()
                URL.revokeObjectURL(url)
              }}
              style={{ padding: '8px 16px', background: '#28a745', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <i className="fas fa-file-export"></i>Export CSV
            </button>
          </div>
        )}

        {deliveryView === 'kanban' ? (
          <div style={{ display: 'flex', gap: '20px', height: 'calc(100vh - 200px)' }}>
            
            <div style={{ flex: 1, background: '#f8f9fa', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', padding: '12px 16px', background: '#ff4d6a', borderRadius: '8px' }}>
                <div style={{ fontWeight: 600, fontSize: '15px', color: '#fff' }}>
                  <i className="fas fa-exclamation-triangle" style={{ marginRight: '8px' }}></i>Overdue
                </div>
                <div style={{ background: '#fff', color: '#ff4d6a', padding: '4px 12px', borderRadius: '20px', fontWeight: 600, fontSize: '13px' }}>
                  {overdueDeliveries.length}
                </div>
              </div>
              <div 
                onScroll={handleScroll('overdue', overdueDeliveries.length)}
                style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}
              >
                {overdueDeliveries.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '30px', color: '#888', fontSize: '13px' }}>No overdue</div>
                ) : (
                  <>
                    {visibleOverdue.map(([vendor, items]) => (
                      <div key={vendor}>
                        <div style={{ fontSize: '12px', fontWeight: 600, color: '#1a1a1a', marginBottom: '8px', paddingBottom: '6px', borderBottom: '2px solid #e0e0e0' }}>
                          {vendor} <span style={{ color: '#888', fontWeight: 400 }}>({items.length})</span>
                        </div>
                        {items.map((item: any, idx: number) => {
                          const dueDate = getDeliveryDate(item)
                          const poLine = item.PODetail_POLine || item.PODetail1_POLine || item.PODetail_LineNum || item.PORel_LineNum || ''
                          const relNum = item.PORel_PORelNum || ''
                          const qty = Number(item.PORel_XRelQty || 0)
                          const partNum = item.PODetail_PartNum || item.PODetail1_PartNum || ''
                          const revision = item.Calculated_ConverRev || item.PODetail_RevisionNum || item.PODetail1_RevisionNum || ''
                          const company = item.PORel_Company || item.PODetail1_Company || ''
                          const plant = item.PORel_Plant || ''
                          const classId = (item as any)['Part1_ClassID'] || (item as any)['PODetail_Part1_ClassID'] || item.PODetail_ClassID || item.PODetail1_ClassID || ''
                          
                          let delayDays = 0
                          if (dueDate) {
                            delayDays = Math.max(0, Math.floor((todayRef.getTime() - new Date(dueDate).getTime()) / (1000 * 60 * 60 * 24)))
                          }

                          return (
                            <div key={idx} onClick={() => setModalData(item)} style={{ background: '#fff', borderRadius: '8px', padding: '12px 14px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', borderLeft: '4px solid #ff4d6a', cursor: 'pointer', marginBottom: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'stretch' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                <div style={{ fontSize: '12px', color: '#1a1a1a', fontWeight: 600 }}>{company} | {plant}</div>
                                <div style={{ fontSize: '12px', color: '#1a1a1a' }}>
                                    PO : {item.PODetail_PONUM || item.PODetail1_PONUM}
                                    {(item.PODetail1_FS_GRef_c || item.PODetail_FS_GRef_c) && (
                                      <span style={{ background: '#0d6efd', color: '#fff', padding: '2px 6px', borderRadius: '12px', fontSize: '9px', fontWeight: 600, marginLeft: '6px' }}>G/REF {item.PODetail1_FS_GRef_c || item.PODetail_FS_GRef_c || (item as any).GRef}</span>
                                    )}
                                  </div>
                                <div style={{ fontSize: '12px', color: '#1a1a1a' }}>Line / Release : #{poLine}-{relNum}</div>
                                <div style={{ fontSize: '12px', color: '#1a1a1a' }}>Part : {partNum}{classId && <span style={{ background: '#6c757d', color: '#fff', padding: '2px 6px', borderRadius: '12px', fontSize: '9px', fontWeight: 600, marginLeft: '6px' }}>{classId}</span>}</div>
                                {classId === 'PKMT' && revision && <div style={{ fontSize: '12px', color: '#1a1a1a' }}>Rev : {revision}</div>}
                              </div>

                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'space-between' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                                  <div style={{ fontSize: '12px', color: '#666' }}>Delivery Date - {formatDate(dueDate)}</div>
                                  <div style={{ background: '#ffe4e8', color: '#e00000', padding: '3px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 700, letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                                    {delayDays} days
                                  </div>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', marginTop: '8px' }}>
                                  <div style={{ fontSize: '11px', color: '#888' }}>Quantity</div>
                                  <div style={{ fontSize: '13px', color: '#1a1a1a' }}>{qty.toLocaleString()} {item.PORel_UM || item.PODetail1_IUM || item.PODetail_IUM || 'pcs'}</div>
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ))}
                    {overdueDeliveries.length > deliveryStatusLimits.overdue && (
                      <div style={{ textAlign: 'center', padding: '12px', color: '#666', fontSize: '11px', fontWeight: 600, letterSpacing: '0.5px' }}>
                        <i className="fas fa-spinner fa-spin" style={{ marginRight: '6px' }}></i>
                        Loading more items ({overdueDeliveries.length - deliveryStatusLimits.overdue} remaining)...
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            <div style={{ flex: 1, background: '#f8f9fa', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', padding: '12px 16px', background: '#ffc107', borderRadius: '8px' }}>
                <div style={{ fontWeight: 600, fontSize: '15px', color: '#1a1a1a' }}>
                  <i className="fas fa-clock" style={{ marginRight: '8px' }}></i>Expected Deliveries
                </div>
                <div style={{ background: '#1a1a1a', color: '#ffc107', padding: '4px 12px', borderRadius: '20px', fontWeight: 600, fontSize: '13px' }}>
                  {todayPendingDeliveries.length}
                </div>
              </div>
              <div 
                onScroll={handleScroll('expected', todayPendingDeliveries.length)}
                style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}
              >
                {todayPendingDeliveries.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '30px', color: '#888', fontSize: '13px' }}>No expected deliveries today</div>
                ) : (
                  <>
                    {visibleExpected.map(([vendor, items]) => (
                    <div key={vendor}>
                      <div style={{ fontSize: '12px', fontWeight: 600, color: '#1a1a1a', marginBottom: '8px', paddingBottom: '6px', borderBottom: '2px solid #e0e0e0' }}>
                        {vendor} <span style={{ color: '#888', fontWeight: 400 }}>({items.length})</span>
                      </div>
                        {items.map((item: any, idx: number) => {
                          const dueDate = getDeliveryDate(item)
                          const poLine = item.PODetail_POLine || item.PODetail1_POLine || item.PODetail_LineNum || item.PORel_LineNum || ''
                          const relNum = item.PORel_PORelNum || ''
                          const qty = Number(item.PORel_XRelQty || 0)
                          const partNum = item.PODetail_PartNum || item.PODetail1_PartNum || ''
                          const revision = item.Calculated_ConverRev || item.PODetail_RevisionNum || item.PODetail1_RevisionNum || ''
                          const company = item.PORel_Company || item.PODetail1_Company || ''
                          const plant = item.PORel_Plant || ''
const classId = (item as any)['Part1_ClassID'] || (item as any)['PODetail_Part1_ClassID'] || item.PODetail_ClassID || item.PODetail1_ClassID || ''
                           const dueDateObj = dueDate ? new Date(dueDate) : null
                           const todayObj = new Date()
                           todayObj.setHours(0,0,0,0)
                           const daysDiff = dueDateObj ? Math.ceil((dueDateObj.getTime() - todayObj.getTime()) / (1000 * 60 * 60 * 24)) : null
                           let dateLabel = ''
                           let dateBg = ''
                           let dateColor = ''
                           if (daysDiff !== null) {
                             if (daysDiff === 0) {
                               dateLabel = 'TODAY'
                               dateBg = '#e6f9ed'
                               dateColor = '#1a7a3f'
                             } else if (daysDiff === 1) {
                               dateLabel = 'TOMORROW'
                               dateBg = '#e8f4ff'
                               dateColor = '#0069A5'
                             } else if (daysDiff > 1) {
                               dateLabel = `UPCOMING - ${daysDiff} DAYS`
                               dateBg = '#fff3e0'
                               dateColor = '#ef6c00'
                             }
                           }
                           
                           return (
                            <div key={idx} onClick={() => setModalData(item)} style={{ background: '#fff', borderRadius: '8px', padding: '12px 14px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', borderLeft: '4px solid #ffc107', cursor: 'pointer', marginBottom: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'stretch' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                <div style={{ fontSize: '12px', color: '#1a1a1a', fontWeight: 600 }}>{company} | {plant}</div>
                                <div style={{ fontSize: '12px', color: '#1a1a1a' }}>
                                    PO : {item.PODetail_PONUM || item.PODetail1_PONUM}
                                    {(item.PODetail1_FS_GRef_c || item.PODetail_FS_GRef_c) && (
                                      <span style={{ background: '#0d6efd', color: '#fff', padding: '2px 6px', borderRadius: '12px', fontSize: '9px', fontWeight: 600, marginLeft: '6px' }}>G/REF {item.PODetail1_FS_GRef_c || item.PODetail_FS_GRef_c || (item as any).GRef}</span>
                                    )}
                                  </div>
                                <div style={{ fontSize: '12px', color: '#1a1a1a' }}>Line / Release : #{poLine}-{relNum}</div>
                                <div style={{ fontSize: '12px', color: '#1a1a1a' }}>Part : {partNum}{classId && <span style={{ background: '#6c757d', color: '#fff', padding: '2px 6px', borderRadius: '12px', fontSize: '9px', fontWeight: 600, marginLeft: '6px' }}>{classId}</span>}</div>
                                {classId === 'PKMT' && revision && <div style={{ fontSize: '12px', color: '#1a1a1a' }}>Rev : {revision}</div>}
                              </div>

                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'space-between' }}>
<div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                                   <div style={{ fontSize: '12px', color: '#666' }}>Delivery Date - {formatDate(dueDate)}</div>
                                   {dateLabel && (
                                     <div style={{ background: dateBg, color: dateColor, padding: '3px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 700, letterSpacing: '0.5px' }}>
                                       {dateLabel}
                                     </div>
                                   )}
                                 </div>
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', marginTop: '8px' }}>
                                  <div style={{ fontSize: '11px', color: '#888' }}>Quantity</div>
                                  <div style={{ fontSize: '13px', color: '#1a1a1a' }}>{qty.toLocaleString()} {item.PORel_UM || item.PODetail1_IUM || item.PODetail_IUM || 'pcs'}</div>
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ))}
                    {todayPendingDeliveries.length > deliveryStatusLimits.expected && (
                      <div style={{ textAlign: 'center', padding: '12px', color: '#666', fontSize: '11px', fontWeight: 600, letterSpacing: '0.5px' }}>
                        <i className="fas fa-spinner fa-spin" style={{ marginRight: '6px' }}></i>
                        Loading more items ({todayPendingDeliveries.length - deliveryStatusLimits.expected} remaining)...
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            <div style={{ flex: 1, background: '#f8f9fa', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', padding: '12px 16px', background: '#28a745', borderRadius: '8px' }}>
                <div style={{ fontWeight: 600, fontSize: '15px', color: '#fff' }}>
                  <i className="fas fa-check-circle" style={{ marginRight: '8px' }}></i>Received
                </div>
                <div style={{ background: '#fff', color: '#28a745', padding: '4px 12px', borderRadius: '20px', fontWeight: 600, fontSize: '13px' }}>
                  {receivedDeliveries.length}
                </div>
              </div>
              <div 
                onScroll={handleScroll('received', receivedDeliveries.length)}
                style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}
              >
                {receivedDeliveries.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '30px', color: '#888', fontSize: '13px' }}>No received deliveries</div>
                ) : (
                  <>
                    {visibleReceived.map(([vendor, items]) => (
                    <div key={vendor}>
                      <div style={{ fontSize: '12px', fontWeight: 600, color: '#1a1a1a', marginBottom: '8px', paddingBottom: '6px', borderBottom: '2px solid #e0e0e0' }}>
                        {vendor} <span style={{ color: '#888', fontWeight: 400 }}>({items.length})</span>
                      </div>
                        {items.map((item: any, idx: number) => {
                          const poLine = item.PODetail_POLine || item.PODetail1_POLine || item.PODetail_LineNum || item.PORel_LineNum || ''
                           const relNum = item.PORel_PORelNum || ''
                           const rcvQty = Number(item.Calculated_ReceivedQty || item.RcvDtl_OurQty || 0)
                           const partNum = item.PODetail_PartNum || item.PODetail1_PartNum || ''
                          const revision = item.Calculated_ConverRev || item.PODetail_RevisionNum || item.PODetail1_RevisionNum || ''
                          const company = item.PORel_Company || item.PODetail1_Company || ''
                          const plant = item.PORel_Plant || ''
                          const classId = (item as any)['Part1_ClassID'] || (item as any)['PODetail_Part1_ClassID'] || item.PODetail_ClassID || item.PODetail1_ClassID || ''

                          const receiptDate = item.Calculated_ReceiptDateMax ? new Date(item.Calculated_ReceiptDateMax as string) : null
                          const dueDate = getDeliveryDate(item) ? new Date(getDeliveryDate(item)) : null
                          receiptDate?.setHours(0,0,0,0)
                          dueDate?.setHours(0,0,0,0)

                          let statusLabel = ''
                          let statusBg = ''
                          let statusColor = ''
                          if (receiptDate && dueDate) {
                            if (receiptDate > dueDate) {
                              const lateDays = Math.floor((receiptDate.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24))
                              statusLabel = `LATE - ${lateDays} DAYS`
                              statusBg = '#ffe4e8'
                              statusColor = '#e00000'
                            } else if (receiptDate < dueDate) {
                              const advanceDays = Math.floor((dueDate.getTime() - receiptDate.getTime()) / (1000 * 60 * 60 * 24))
                              statusLabel = `ADVANCE - ${advanceDays} DAYS`
                              statusBg = '#e8f4ff'
                              statusColor = '#0069A5'
                            } else {
                              statusLabel = 'ON-TIME'
                              statusBg = '#e6f9ed'
                              statusColor = '#1a7a3f'
                            }
                          }

                          return (
                            <div key={idx} onClick={() => setModalData(item)} style={{ background: '#fff', borderRadius: '8px', padding: '12px 14px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', borderLeft: '4px solid #28a745', cursor: 'pointer', marginBottom: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'stretch' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                <div style={{ fontSize: '12px', color: '#1a1a1a', fontWeight: 600 }}>{company} | {plant}</div>
                                <div style={{ fontSize: '12px', color: '#1a1a1a' }}>
                                    PO : {item.PODetail_PONUM || item.PODetail1_PONUM}
                                    {(item.PODetail1_FS_GRef_c || item.PODetail_FS_GRef_c || (item as any).GRef) && (
                                      <span style={{ background: '#0d6efd', color: '#fff', padding: '2px 6px', borderRadius: '12px', fontSize: '9px', fontWeight: 600, marginLeft: '6px' }}>G/REF {item.PODetail1_FS_GRef_c || item.PODetail_FS_GRef_c || (item as any).GRef}</span>
                                    )}
                                  </div>
                                <div style={{ fontSize: '12px', color: '#1a1a1a' }}>Line / Release : #{poLine}-{relNum}</div>
                                <div style={{ fontSize: '12px', color: '#1a1a1a' }}>Part : {partNum}{classId && <span style={{ background: '#6c757d', color: '#fff', padding: '2px 6px', borderRadius: '12px', fontSize: '9px', fontWeight: 600, marginLeft: '6px' }}>{classId}</span>}</div>
                                {classId === 'PKMT' && revision && <div style={{ fontSize: '12px', color: '#1a1a1a' }}>Rev : {revision}</div>}
                                {item.Calculated_ListPackingSlip && <div style={{ fontSize: '12px', color: '#1a1a1a' }}>Packing Slip : {item.Calculated_ListPackingSlip}</div>}
                              </div>

                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'space-between' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                                  <div style={{ fontSize: '12px', color: '#666' }}>Receipt Date - {formatDate(item.Calculated_ReceiptDateMax)}</div>
                                  {statusLabel && (
                                    <div style={{ background: statusBg, color: statusColor, padding: '3px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 700, letterSpacing: '0.5px' }}>
                                      {statusLabel}
                                    </div>
                                  )}
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', marginTop: '8px' }}>
                                  <div style={{ fontSize: '11px', color: '#888' }}>Quantity</div>
                                  <div style={{ fontSize: '13px', color: '#1a1a1a' }}>{rcvQty.toLocaleString()}/{Number(item.PORel_XRelQty || 0).toLocaleString()} {item.PODetail1_IUM || item.PODetail_IUM || 'KG'}</div>
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ))}
                    {receivedDeliveries.length > deliveryStatusLimits.received && (
                      <div style={{ textAlign: 'center', padding: '12px', color: '#666', fontSize: '11px', fontWeight: 600, letterSpacing: '0.5px' }}>
                        <i className="fas fa-spinner fa-spin" style={{ marginRight: '6px' }}></i>
                        Loading more items ({receivedDeliveries.length - deliveryStatusLimits.received} remaining)...
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
</div>
          ) : (
            <div style={{ background: '#fff', borderRadius: '12px', padding: '16px' }}>
            {(() => {
              const paginatedData = filteredDeliveryData.slice((tablePage - 1) * pageSize, tablePage * pageSize)
              return (
                <div style={{ width: '100%', overflowX: 'auto' }}>
                  <table style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', fontSize: '12px' }}>
                    <colgroup>
                      <col style={{ width: '90px' }} />
                      <col style={{ width: '80px' }} />
                      <col style={{ width: '110px' }} />
                      <col style={{ width: '120px' }} />
                      <col style={{ width: '140px' }} />
                      <col style={{ width: '90px' }} />
                      <col style={{ width: '70px' }} />
                      <col style={{ width: '120px' }} />
                      <col style={{ width: '220px' }} />
                      <col style={{ width: '100px' }} />
                      <col style={{ width: '120px' }} />
                      <col style={{ width: '120px' }} />
                    </colgroup>
                    <thead>
                      <tr style={{ background: '#f8fafd' }}>
                        <th style={{ padding: '12px 10px' }}>
                          <div className="th-inner">
                            <span className="th-title">Company</span>
                            {showDeliveryFilters && (
                              <input 
                                type="text" 
                                className="filter-input-inline"
                                placeholder="Filter..."
                                style={{ background: '#fff', color: '#1a1a1a', border: '1px solid #cbd5e1' }}
                                value={deliveryColumnFilters.company || ''}
                                onChange={(e) => setDeliveryColumnFilters(prev => ({ ...prev, company: e.target.value }))}
                                onClick={(e) => e.stopPropagation()}
                              />
                            )}
                          </div>
                        </th>
                        <th style={{ padding: '12px 10px' }}>
                          <div className="th-inner">
                            <span className="th-title">Plant</span>
                            {showDeliveryFilters && (
                              <input 
                                type="text" 
                                className="filter-input-inline"
                                placeholder="Filter..."
                                style={{ background: '#fff', color: '#1a1a1a', border: '1px solid #cbd5e1' }}
                                value={deliveryColumnFilters.plant || ''}
                                onChange={(e) => setDeliveryColumnFilters(prev => ({ ...prev, plant: e.target.value }))}
                                onClick={(e) => e.stopPropagation()}
                              />
                            )}
                          </div>
                        </th>
                        <th style={{ padding: '12px 10px' }}>
                          <div className="th-inner">
                            <span className="th-title">PO Number</span>
                            {showDeliveryFilters && (
                              <input 
                                type="text" 
                                className="filter-input-inline"
                                placeholder="Filter..."
                                style={{ background: '#fff', color: '#1a1a1a', border: '1px solid #cbd5e1' }}
                                value={deliveryColumnFilters.ponum || ''}
                                onChange={(e) => setDeliveryColumnFilters(prev => ({ ...prev, ponum: e.target.value }))}
                                onClick={(e) => e.stopPropagation()}
                              />
                            )}
                          </div>
                        </th>
                        <th style={{ padding: '12px 10px' }}>
                          <div className="th-inner">
                            <span className="th-title">Line/Release</span>
                            {showDeliveryFilters && (
                              <input 
                                type="text" 
                                className="filter-input-inline"
                                placeholder="Filter..."
                                style={{ background: '#fff', color: '#1a1a1a', border: '1px solid #cbd5e1' }}
                                value={deliveryColumnFilters.linerelease || ''}
                                onChange={(e) => setDeliveryColumnFilters(prev => ({ ...prev, linerelease: e.target.value }))}
                                onClick={(e) => e.stopPropagation()}
                              />
                            )}
                          </div>
                        </th>
                        <th style={{ padding: '12px 10px' }}>
                          <div className="th-inner">
                            <span className="th-title">Part Num</span>
                            {showDeliveryFilters && (
                              <input 
                                type="text" 
                                className="filter-input-inline"
                                placeholder="Filter..."
                                style={{ background: '#fff', color: '#1a1a1a', border: '1px solid #cbd5e1' }}
                                value={deliveryColumnFilters.partnum || ''}
                                onChange={(e) => setDeliveryColumnFilters(prev => ({ ...prev, partnum: e.target.value }))}
                                onClick={(e) => e.stopPropagation()}
                              />
                            )}
                          </div>
                        </th>
                        <th style={{ padding: '12px 10px' }}>
                          <div className="th-inner">
                            <span className="th-title">ClassID</span>
                            {showDeliveryFilters && (
                              <input 
                                type="text" 
                                className="filter-input-inline"
                                placeholder="Filter..."
                                style={{ background: '#fff', color: '#1a1a1a', border: '1px solid #cbd5e1' }}
                                value={deliveryColumnFilters.classid || ''}
                                onChange={(e) => setDeliveryColumnFilters(prev => ({ ...prev, classid: e.target.value }))}
                                onClick={(e) => e.stopPropagation()}
                              />
                            )}
                          </div>
                        </th>
                        <th style={{ padding: '12px 10px' }}>
                          <div className="th-inner">
                            <span className="th-title">Ver</span>
                            {showDeliveryFilters && (
                              <input 
                                type="text" 
                                className="filter-input-inline"
                                placeholder="Filter..."
                                style={{ background: '#fff', color: '#1a1a1a', border: '1px solid #cbd5e1' }}
                                value={deliveryColumnFilters.version || ''}
                                onChange={(e) => setDeliveryColumnFilters(prev => ({ ...prev, version: e.target.value }))}
                                onClick={(e) => e.stopPropagation()}
                              />
                            )}
                          </div>
                        </th>
                        <th style={{ padding: '12px 10px' }}>
                          <div className="th-inner">
                            <span className="th-title">Date</span>
                            {showDeliveryFilters && (
                              <input 
                                type="text" 
                                className="filter-input-inline"
                                placeholder="Filter..."
                                style={{ background: '#fff', color: '#1a1a1a', border: '1px solid #cbd5e1' }}
                                value={deliveryColumnFilters.duedate || ''}
                                onChange={(e) => setDeliveryColumnFilters(prev => ({ ...prev, duedate: e.target.value }))}
                                onClick={(e) => e.stopPropagation()}
                              />
                            )}
                          </div>
                        </th>
                        <th style={{ padding: '12px 10px' }}>
                          <div className="th-inner">
                            <span className="th-title">Supplier</span>
                            {showDeliveryFilters && (
                              <input 
                                type="text" 
                                className="filter-input-inline"
                                placeholder="Filter..."
                                style={{ background: '#fff', color: '#1a1a1a', border: '1px solid #cbd5e1' }}
                                value={deliveryColumnFilters.supplier || ''}
                                onChange={(e) => setDeliveryColumnFilters(prev => ({ ...prev, supplier: e.target.value }))}
                                onClick={(e) => e.stopPropagation()}
                              />
                            )}
                          </div>
                        </th>
                        <th style={{ padding: '12px 10px' }}>
                          <div className="th-inner">
                            <span className="th-title">GRef</span>
                            {showDeliveryFilters && (
                              <input 
                                type="text" 
                                className="filter-input-inline"
                                placeholder="Filter..."
                                style={{ background: '#fff', color: '#1a1a1a', border: '1px solid #cbd5e1' }}
                                value={deliveryColumnFilters.gref || ''}
                                onChange={(e) => setDeliveryColumnFilters(prev => ({ ...prev, gref: e.target.value }))}
                                onClick={(e) => e.stopPropagation()}
                              />
                            )}
                          </div>
                        </th>
                        <th style={{ padding: '12px 10px' }}>
                          <div className="th-inner">
                            <span className="th-title">Qty</span>
                            {showDeliveryFilters && (
                              <input 
                                type="text" 
                                className="filter-input-inline"
                                placeholder="Filter..."
                                style={{ background: '#fff', color: '#1a1a1a', border: '1px solid #cbd5e1' }}
                                value={deliveryColumnFilters.qty || ''}
                                onChange={(e) => setDeliveryColumnFilters(prev => ({ ...prev, qty: e.target.value }))}
                                onClick={(e) => e.stopPropagation()}
                              />
                            )}
                          </div>
                        </th>
                        <th style={{ padding: '12px 10px' }}>
                          <div className="th-inner">
                            <span className="th-title">Status</span>
                            {showDeliveryFilters && (
                              <input 
                                type="text" 
                                className="filter-input-inline"
                                placeholder="Filter..."
                                style={{ background: '#fff', color: '#1a1a1a', border: '1px solid #cbd5e1' }}
                                value={deliveryColumnFilters.status || ''}
                                onChange={(e) => setDeliveryColumnFilters(prev => ({ ...prev, status: e.target.value }))}
                                onClick={(e) => e.stopPropagation()}
                              />
                            )}
                          </div>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedData.length === 0 ?
                        <tr>
                          <td colSpan={12} style={{ padding: '60px', textAlign: 'center', color: '#94a3b8', fontSize: '14px' }}>
                            <i className="fas fa-search" style={{ display: 'block', fontSize: '24px', marginBottom: '12px', opacity: 0.3 }}></i>
                            No deliveries match your filters
                          </td>
                        </tr>
                        : paginatedData.map((item: any, idx: number) => {
                          const dueDate = getDeliveryDate(item)
                          const poLine = item.PODetail_POLine || item.PODetail1_POLine || item.PODetail_LineNum || item.PORel_LineNum || ''
                          const relNum = item.PORel_PORelNum || ''
                          const qty = Number(item.PORel_XRelQty || 0)
                           const rcvQty = Number(item.Calculated_ReceivedQty || item.RcvDtl_OurQty || 0)
                          const ium = item.PODetail1_IUM || item.PODetail_IUM || ''
                          const company = item.PORel_Company || item.PODetail1_Company || ''
                          const plant = item.PORel_Plant || ''
                          const gref = item.PODetail1_FS_GRef_c || ''
                          const partNum = item.PODetail_PartNum || item.PODetail1_PartNum || ''
                          const classId = (item as any)['Part1_ClassID'] || (item as any)['PODetail_Part1_ClassID'] || item.PODetail_ClassID || item.PODetail1_ClassID || ''
                          const version = item.Calculated_ConverRev || item.PODetail_RevisionNum || item.PODetail1_RevisionNum || ''
                          const isReceived = item.RcvDtl_Received === true || item.RcvDtl_Received === 'true' || !!item.Calculated_ReceiptDateMax
                          const dueDateObj = dueDate ? new Date(dueDate) : null
                          const todayObj = new Date()
                          todayObj.setHours(0,0,0,0)
                          let status = 'Expected Deliveries'
                          let statusBg = '#ffc107'
                          let statusColor = '#1a1a1a'
                          if (isReceived) {
                            status = 'Received'
                            statusBg = '#28a745'
                            statusColor = '#fff'
                          } else if (dueDateObj && dueDateObj < todayObj) {
                            status = 'Overdue'
                            statusBg = '#ff4d6a'
                            statusColor = '#fff'
                          }
                          return (
                            <tr 
                              key={idx} 
                              onClick={() => setModalData(item)} 
                              className="table-row-hover"
                              style={{ borderBottom: '1px solid #edf2f7', cursor: 'pointer' }}
                            >
                              <td style={{ padding: '8px 6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={company}>{company}</td>
                              <td style={{ padding: '8px 6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={plant}>{plant}</td>
                              <td style={{ padding: '8px 6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={item.PODetail_PONUM || item.PODetail1_PONUM}>{item.PODetail_PONUM || item.PODetail1_PONUM}</td>
                              <td style={{ padding: '8px 6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={`#${String(poLine).padStart(2, '0')}-${String(relNum).padStart(2, '0')}`}>#{String(poLine).padStart(2, '0')}-{String(relNum).padStart(2, '0')}</td>
                              <td style={{ padding: '8px 6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={partNum}>{partNum}</td>
                              <td style={{ padding: '8px 6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={classId}>{classId}</td>
                              <td style={{ padding: '8px 6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={version}>{version}</td>
                              <td style={{ padding: '8px 6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={formatDate(dueDate)}>{formatDate(dueDate)}</td>
                              <td style={{ padding: '8px 6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={String(item.Vendor_Name || item.VendorName || item.VendorNum || '')}>{item.Vendor_Name || item.VendorName || item.VendorNum}</td>
                              <td style={{ padding: '8px 6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={gref}>{gref}</td>
                              <td style={{ padding: '8px 6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={`${rcvQty.toLocaleString()} / ${qty.toLocaleString()}${ium ? ` (${ium})` : ''}`}>{rcvQty.toLocaleString()} / {qty.toLocaleString()}{ium ? ` (${ium})` : ''}</td>
                              <td style={{ padding: '8px 6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                <span style={{ background: statusBg, color: statusColor, padding: '2px 6px', borderRadius: '4px', fontSize: '10px', fontWeight: 600 }}>{status}</span>
                              </td>
                            </tr>
                          )
                        })
                      }
                    </tbody>
                  </table>
                </div>
              )
            })()}
          </div>
        )}
        
        {deliveryView === 'list' && (
        <div className="pagination-container">
          <div className="pagination-info">
            Showing <strong>{(tablePage - 1) * pageSize + 1}–{Math.min(tablePage * pageSize, filteredDeliveryData.length)}</strong> of <strong>{filteredDeliveryData.length}</strong>
          </div>
          <div className="pagination-controls">
            <button className="pg-btn" onClick={() => setTablePage(p => Math.max(1, p - 1))} disabled={tablePage === 1}>
              <i className="fas fa-chevron-left"></i>
            </button>
            
            {[...Array(Math.min(5, deliveryTotalPages))].map((_, i) => {
              let p = tablePage
              if (deliveryTotalPages <= 5) p = i + 1
              else if (tablePage <= 3) p = i + 1
              else if (tablePage >= deliveryTotalPages - 2) p = deliveryTotalPages - 4 + i
              else p = tablePage - 2 + i
              
              return (
                <button 
                  key={p} 
                  className={`pg-btn ${tablePage === p ? 'active' : ''}`}
                  onClick={() => setTablePage(p)}
                >
                  {p}
                </button>
              )
            })}
            
            <button className="pg-btn" onClick={() => setTablePage(p => Math.min(deliveryTotalPages, p + 1))} disabled={tablePage === deliveryTotalPages}>
              <i className="fas fa-chevron-right"></i>
            </button>
            
            <select className="pg-select" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setTablePage(1); }}>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
              <option value={100}>100 / page</option>
            </select>
          </div>
        </div>
        )}
      </div>
    )
  }

  const renderPOStatus = () => {
    const now = new Date()
    now.setHours(0, 0, 0, 0)

    const handleScroll = (limitKey: 'overdue' | 'inProgress' | 'completed', totalCount: number) => (e: React.UIEvent<HTMLDivElement>) => {
      const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
      if (scrollHeight - scrollTop - clientHeight < 100) {
        setPoStatusLimits(prev => {
          if (prev[limitKey] < totalCount) {
            return { ...prev, [limitKey]: prev[limitKey] + 15 };
          }
          return prev;
        });
      }
    };

    const { poGroups, overduePOs, inProgressPOs, completedPOs } = poStatusGroupsMemo || { poGroups: new Map(), overduePOs: [], inProgressPOs: [], completedPOs: [] };

    const toggleSelection = (poNum: string) => {
      setSelectedPoNums(prev => {
        const next = new Set(prev)
        if (next.has(poNum)) next.delete(poNum)
        else next.add(poNum)
        return next
      })
    }

    return (
      <div className="view active">
        <div style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <button
            onClick={() => {
              setPoMultiSelectMode(prev => !prev)
              if (poMultiSelectMode) setSelectedPoNums(new Set())
            }}
            style={{
              padding: '8px 16px',
              background: poMultiSelectMode ? '#0069A5' : '#f0f0f0',
              color: poMultiSelectMode ? '#fff' : '#666',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <i className={`fas ${poMultiSelectMode ? 'fa-check-square' : 'fa-square-check'}`}></i>
            {poMultiSelectMode ? 'Exit Selection' : 'Select POs to Export'}
          </button>
          {poMultiSelectMode && (
            <>
              <span style={{ fontSize: '13px', fontWeight: 600, color: '#1a1a1a' }}>
                {selectedPoNums.size} selected
              </span>
              <button
                onClick={() => {
                  const allPoNums = new Set<string>()
                  poGroups.forEach((group) => allPoNums.add(group.poNum))
                  setSelectedPoNums(allPoNums)
                }}
                style={{ padding: '6px 12px', background: '#e8f4f8', color: '#0069A5', border: '1px solid #b8d4e3', borderRadius: '6px', cursor: 'pointer', fontSize: '11px', fontWeight: 600 }}
              >
                Select All
              </button>
              <button
                onClick={() => setSelectedPoNums(new Set())}
                style={{ padding: '6px 12px', background: '#f0f0f0', color: '#666', border: '1px solid #ddd', borderRadius: '6px', cursor: 'pointer', fontSize: '11px', fontWeight: 600 }}
              >
                Deselect All
              </button>
              <button
                onClick={handleMultiExportPDF}
                disabled={selectedPoNums.size === 0 || pdfLoading}
                style={{
                  padding: '8px 16px',
                  background: selectedPoNums.size === 0 ? '#ccc' : '#dc3545',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: selectedPoNums.size === 0 ? 'not-allowed' : 'pointer',
                  fontSize: '12px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  opacity: pdfLoading ? 0.7 : 1
                }}
              >
                {pdfLoading ? (
                  <><i className="fas fa-spinner fa-spin"></i> Generating PDF...</>
                ) : (
                  <><i className="fas fa-file-pdf"></i> Export PDF ({selectedPoNums.size})</>
                )}
              </button>
            </>
          )}
        </div>
        <div style={{ marginBottom: '12px', display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', padding: '10px 14px', background: '#f8f9fa', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div onClick={() => openDatePicker('order')} style={{
              display: 'flex', alignItems: 'center', gap: '6px', padding: '4px 10px', border: '1px solid #cbd5e1',
              borderRadius: '6px', background: '#fff', cursor: 'pointer', fontSize: '11px', color: orderDateFrom ? '#1a1a1a' : '#94a3b8',
              minWidth: '180px', userSelect: 'none'
            }}>
              <i className="fas fa-calendar-alt" style={{ fontSize: '10px', color: '#64748b' }}></i>
              <span>{orderDateFrom ? `${formatDisplayDate(orderDateFrom)} - ${formatDisplayDate(orderDateTo)}` : 'Select order date range'}</span>
            </div>
            {orderDateFrom && (
              <span onClick={() => { setOrderDateFrom(''); setOrderDateTo(''); setOrderDatePreset('all') }} style={{ fontSize: '12px', color: '#94a3b8', cursor: 'pointer' }} title="Clear">
                <i className="fas fa-times"></i>
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div onClick={() => openDatePicker('delivery')} style={{
              display: 'flex', alignItems: 'center', gap: '6px', padding: '4px 10px', border: '1px solid #cbd5e1',
              borderRadius: '6px', background: '#fff', cursor: 'pointer', fontSize: '11px', color: deliveryDateFrom ? '#1a1a1a' : '#94a3b8',
              minWidth: '180px', userSelect: 'none'
            }}>
              <i className="fas fa-calendar-alt" style={{ fontSize: '10px', color: '#64748b' }}></i>
              <span>{deliveryDateFrom ? `${formatDisplayDate(deliveryDateFrom)} - ${formatDisplayDate(deliveryDateTo)}` : 'Select delivery date range'}</span>
            </div>
            {deliveryDateFrom && (
              <span onClick={() => { setDeliveryDateFrom(''); setDeliveryDateTo(''); setDeliveryDatePreset('all') }} style={{ fontSize: '12px', color: '#94a3b8', cursor: 'pointer' }} title="Clear">
                <i className="fas fa-times"></i>
              </span>
            )}
          </div>
        </div>
      </div>
        <div style={{ display: 'flex', gap: '20px', height: 'calc(100vh - 200px)', marginTop: '20px' }}>
          {[
            { title: 'Overdue', icon: 'fa-exclamation-triangle', data: overduePOs, color: '#ff4d6a', limitKey: 'overdue' as const },
            { title: 'In Progress', icon: 'fa-clock', data: inProgressPOs, color: '#ffc107', limitKey: 'inProgress' as const },
            { title: 'Completed', icon: 'fa-check-circle', data: completedPOs, color: '#28a745', limitKey: 'completed' as const }
          ].map(col => {
            const limit = poStatusLimits[col.limitKey];
            const visibleData = col.data.slice(0, limit);
            return (
              <div key={col.title} style={{ flex: 1, background: '#f8f9fa', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', padding: '12px 16px', background: '#0c2a3f', borderRadius: '8px' }}>
                  <div style={{ fontWeight: 600, fontSize: '15px', color: '#fff' }}>
                    <i className={'fas ' + col.icon} style={{ marginRight: '8px' }}></i>{col.title}
                  </div>
                  <div style={{ background: '#fff', color: '#0c2a3f', padding: '4px 12px', borderRadius: '20px', fontWeight: 600, fontSize: '13px' }}>
                    {col.data.length}
                  </div>
                </div>
                <div 
                  style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}
                  onScroll={handleScroll(col.limitKey, col.data.length)}
                >
                  {col.data.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '40px 20px', color: '#94a3b8', fontSize: '13px' }}>
                      No POs in this category
                    </div>
                   ) : (
                      <>
                        {visibleData.map(group => {
                          const poPercentage = group.totalOrderedQty > 0 ? Math.min(Math.round((group.totalReceivedQty / group.totalOrderedQty) * 100), 100) : 0;
                          const radius = 20;
                          const circumference = 2 * Math.PI * radius;
                          const strokeDasharray = ((poPercentage / 100) * circumference) + ' ' + circumference;
                          
                          let dimension = null;
                          let windowValue = null;
                          let materialValue = null;
                          let printingValue = null;
                          let mfgDateValue = null;
                          let expDateValue = null;
                          const firstPKMTLine = Array.from(group.lines?.values() || []).find((line: any) => {
                            const firstItem = line.items?.[0] || {};
                            const classId = firstItem['Part1_ClassID'] || firstItem['PODetail_Part1_ClassID'] || firstItem['PODetail_ClassID'] || firstItem['PODetail1_ClassID'] || '';
                            return classId === 'PKMT';
                          });
                          if (firstPKMTLine) {
                            const firstItem = firstPKMTLine.items?.[0] || {};
                            const length = firstItem['PODetail1_FS_PartLength_c'] || '';
                            const width = firstItem['PODetail1_FS_PartWidth_c'] || '';
                            const height = firstItem['PODetail1_FS_PartHeight_c'] || '';
                            dimension = (length || width || height) ? `${length || '-'} x ${width || '-'} x ${height || '-'}` : '-';
                            const window1 = firstItem['PODetail1_FS_Window_c'] || '';
                            const window2 = firstItem['PODetail1_FS_Window2_c'] || '';
                            windowValue = `${window1}${window1 && window2 ? ' , ' : ''}${window2}`;
                            const material = firstItem['PODetail1_FS_CommentText_c'] || '';
                            materialValue = material || '-';
                            const printing = firstItem['PODetail1_FS_CommercialColor_c'] || '';
                            printingValue = printing || '-';
                            const mfgDate = firstItem['PODetail1_FS_MfgDates_c'] || '';
                            mfgDateValue = mfgDate || '-';
                            const expDate = firstItem['PODetail1_FS_ExpDates_c'] || '';
                            expDateValue = expDate || '-';
                          }

                          const isSelected = selectedPoNums.has(group.poNum);
                          
                          return (
                            <div
                              key={group.groupKey}
                              onClick={() => {
                                if (poMultiSelectMode) {
                                  toggleSelection(group.poNum)
                                } else {
                                  setModalData(group as any)
                                }
                              }}
                              style={{
                                background: isSelected ? '#f0f9ff' : '#fff',
                                borderRadius: '8px',
                                padding: '12px 14px',
                                boxShadow: '0 2px 4px rgba(0,0,0,0.05)',
                                borderTop: isSelected ? '2px solid #3b82f6' : '1px solid #eee',
                                borderRight: isSelected ? '2px solid #3b82f6' : '1px solid #eee',
                                borderBottom: isSelected ? '2px solid #3b82f6' : '1px solid #eee',
                                borderLeft: '4px solid ' + col.color,
                                cursor: 'pointer',
                                position: 'relative'
                              }}
                            >
                              {poMultiSelectMode && (
                                <div
                                  onClick={(e) => { e.stopPropagation(); toggleSelection(group.poNum) }}
                                  style={{
                                    position: 'absolute',
                                    top: '8px',
                                    left: '8px',
                                    zIndex: 2,
                                    width: '22px',
                                    height: '22px',
                                    borderRadius: '50%',
                                    border: isSelected ? '2px solid #3b82f6' : '2px solid #94a3b8',
                                    background: isSelected ? '#3b82f6' : '#fff',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s'
                                  }}
                                >
                                  {isSelected && (
                                    <div style={{
                                      width: '8px',
                                      height: '8px',
                                      borderRadius: '50%',
                                      background: '#fff'
                                    }} />
                                  )}
                                </div>
                              )}
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', paddingLeft: poMultiSelectMode ? '32px' : '0' }}>
                                <div style={{ flex: 1 }}>
                                  <div style={{ fontSize: '14px', fontWeight: 600, color: '#1a1a1a', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    PO {group.poNum}
                                  </div>
                                  <div style={{ fontSize: '11px', color: '#666', marginBottom: '4px' }}>{group.company} | {group.plant}</div>
                                  <div style={{ fontSize: '11px', color: '#666', marginBottom: '8px' }}>Vendor: {group.vendor}</div>
                                  <div style={{ fontSize: '11px', color: '#666', marginBottom: '8px' }}>Order Date: {group.orderDate}</div>
                                  {group.deliveryDate && <div style={{ fontSize: '11px', color: '#666', marginBottom: '8px' }}>Delivery Date: {group.deliveryDate}</div>}
                                </div>
                                <div style={{ marginLeft: '10px' }}>
                                  <svg width="50" height="50" style={{ transform: 'rotate(-90deg)' }}>
                                    <circle cx="25" cy="25" r={radius} fill="none" stroke="#e0e0e0" strokeWidth="4" />
                                    <circle cx="25" cy="25" r={radius} fill="none" stroke={poPercentage >= 100 ? '#28a745' : poPercentage > 0 ? '#ffc107' : '#e0e0e0'} strokeWidth="4" strokeDasharray={strokeDasharray} strokeLinecap="round" />
                                    <text x="25" y="25" fill="#1a1a1a" textAnchor="middle" dominantBaseline="central" style={{ fontSize: '10px', fontWeight: 700, transform: 'rotate(90deg)', transformOrigin: '25px 25px' }}>{poPercentage}%</text>
                                  </svg>
                                </div>
                              </div>
                              <div style={{ fontSize: '11px', color: '#1a1a1a', fontWeight: 600, marginBottom: '4px' }}>Lines:</div>
                              {Array.from(group.lines.values()).sort((a, b) => Number(a.poLine) - Number(b.poLine)).map((line, idx) => {
                                const percentage = line.totalQty > 0 ? Math.min((line.receivedQty / line.totalQty) * 100, 100) : 0;
                                return (
                                  <div key={idx} style={{ fontSize: '11px', color: '#666', paddingLeft: '8px', marginBottom: '8px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>{line.poLine} - {line.partNum}{line.items?.[0] && (line.items[0]['Part1_ClassID'] === 'PKMT' || line.items[0]['PODetail_Part1_ClassID'] === 'PKMT' || line.items[0]['PODetail_ClassID'] === 'PKMT' || line.items[0]['PODetail1_ClassID'] === 'PKMT') && (line.items[0]['Calculated_ConverRev'] || line.items[0]['PODetail_RevisionNum'] || line.items[0]['PODetail1_RevisionNum']) && <span> ({line.items[0]['Calculated_ConverRev'] || line.items[0]['PODetail_RevisionNum'] || line.items[0]['PODetail1_RevisionNum']})</span>}
                                      {line.items?.[0] && (line.items[0]['PODetail1_FS_GRef_c'] || line.items[0]['PODetail_FS_GRef_c']) && <span style={{ background: '#0d6efd', color: '#fff', padding: '2px 6px', borderRadius: '12px', fontSize: '9px', fontWeight: 600, marginLeft: '6px' }}>G/REF {line.items[0]['PODetail1_FS_GRef_c'] || line.items[0]['PODetail_FS_GRef_c']}</span>}</span>
                                      <span style={{ fontWeight: 600 }}>{line.receivedQty.toLocaleString()} / {line.totalQty.toLocaleString()} PCS</span>
                                    </div>
                                    <div style={{ height: '6px', background: '#f0f0f0', borderRadius: '3px', overflow: 'hidden', border: '1px solid #e0e0e0' }}>
                                      <div style={{ height: '100%', width: `${percentage}%`, background: percentage >= 100 ? '#28a745' : percentage > 0 ? '#ffc107' : '#cbd5e1', borderRadius: '3px', transition: 'width 0.3s' }}></div>
                                    </div>
                                  </div>
                                );
                              })}
                              {dimension && (
                                <div style={{ marginTop: '8px', paddingLeft: '8px' }}>
                                  <div style={{ fontSize: '10px', fontWeight: 500, letterSpacing: '0.08em', color: '#1a5fa8', textTransform: 'uppercase', marginBottom: '6px' }}>Information</div>
                                  <div style={{ fontSize: '10px', color: '#666', marginBottom: '2px' }}>Dimension (mm): {dimension}</div>
                                  <div style={{ fontSize: '10px', color: '#666', marginBottom: '2px' }}>Window: {windowValue || '-'}</div>
                                  <div style={{ fontSize: '10px', color: '#666', marginBottom: '2px' }}>Material: {materialValue || '-'}</div>
                                  <div style={{ fontSize: '10px', color: '#666', marginBottom: '2px' }}>Printing: {printingValue || '-'}</div>
                                  <div style={{ fontSize: '10px', color: '#666', marginBottom: '2px' }}>MFG Date: {mfgDateValue || '-'}</div>
                                  <div style={{ fontSize: '10px', color: '#666' }}>EXP Date: {expDateValue || '-'}</div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                        {col.data.length > limit && (
                          <div style={{ textAlign: 'center', padding: '12px', color: '#666', fontSize: '11px', fontWeight: 600, letterSpacing: '0.5px' }}>
                            <i className="fas fa-spinner fa-spin" style={{ marginRight: '6px' }}></i>
                            Loading more POs ({col.data.length - limit} remaining)...
                          </div>
                        )}
                      </>
                    )}
                 </div>
               </div>
             );
           })}
         </div>

        <div className="debug-bar" style={{ marginTop: '20px' }}>
          <i className="fas fa-info-circle"></i> PO Status: {companyFilter} · {plantFilter} · {classIdFilter} · Unique PO+Line: {poGroups.size} (Overdue: {overduePOs.length}, In Progress: {inProgressPOs.length}, Completed: {completedPOs.length})
        </div>
      </div>
    )
  }

  const renderDateRangePicker = () => {
    if (!showDatePicker) return null
    const tab = datePickerTab
    const current = tempDateRanges[tab]
    const numCols = 7

    const renderSingleCalendar = (target: 'from' | 'to') => {
      const month = target === 'from' ? pickerFromMonth : pickerToMonth
      const setMonth = target === 'from' ? setPickerFromMonth : setPickerToMonth
      const year = month.getFullYear()
      const m = month.getMonth()
      const firstDay = new Date(year, m, 1).getDay()
      const daysInMonth = new Date(year, m + 1, 0).getDate()
      const today = new Date(); today.setHours(0,0,0,0)

      const cells: React.ReactNode[] = []
      for (let i = 0; i < firstDay; i++) cells.push(<div key={`e${i}`} />)
      for (let d = 1; d <= daysInMonth; d++) {
        const date = new Date(year, m, d)
        const dateStr = localDateStr(date)
        const isToday = date.getTime() === today.getTime()
        const isFrom = current.from === dateStr
        const isTo = current.to === dateStr
        const inRange = isInRange(date, current.from, current.to)

        cells.push(
          <div key={d}
            onClick={() => {
              const next = { ...tempDateRanges }
              if (target === 'from') {
                if (!current.from || (current.from && current.to)) {
                  next[tab] = { from: dateStr, to: '' }
                } else {
                  if (dateStr < current.from) {
                    next[tab] = { from: dateStr, to: '' }
                  } else {
                    next[tab] = { from: current.from, to: dateStr }
                  }
                }
              } else {
                if (current.from && dateStr < current.from) {
                  next[tab] = { from: dateStr, to: dateStr }
                } else {
                  next[tab] = { from: current.from, to: dateStr }
                }
              }
              setTempDateRanges({ ...next })
            }}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              padding: '0',
              cursor: 'pointer',
              background: isFrom || isTo ? '#1a5fa8' : inRange ? '#e8f0fb' : 'transparent',
              borderRadius: isFrom || isTo ? '50%' : 0,
              color: isFrom || isTo ? '#fff' : inRange ? '#1a5fa8' : '#1a1a1a',
              fontWeight: isFrom || isTo ? 700 : isToday ? 700 : 400,
              fontSize: '13px',
              height: '34px',
              width: '100%'
            }}
          >{d}</div>
        )
      }
      return cells
    }

    const presets = [
      { value: 'customised', label: 'Customised' },
      { value: 'today', label: 'Today' },
      { value: 'last3', label: 'Last 3 Days' },
      { value: 'last7', label: 'Last 7 Days' },
      { value: 'last30', label: 'Last 30 Days' },
      { value: 'last3m', label: 'Last 3 Months' },
      { value: 'last6m', label: 'Last 6 Months' },
      { value: 'last1y', label: 'Last 1 Year' },
    ]

    const handlePickerPreset = (value: string) => {
      if (value === 'customised') return
      const range = computePickerPreset(value)
      const next = { ...tempDateRanges }
      next[tab] = { from: range.from, to: range.to }
      setTempDateRanges(next)
    }

    const handleSelectMonth = (target: 'from' | 'to', yearMonth: string) => {
      const [y, m] = yearMonth.split('-').map(Number)
      const d = new Date(y, m, 1)
      if (target === 'from') setPickerFromMonth(d)
      else setPickerToMonth(d)
    }

    const rangeText = current.from && current.to
      ? `${formatDisplayDate(current.from)} - ${formatDisplayDate(current.to)}`
      : 'Select date range'

    const monthOptions: React.ReactNode[] = []
    for (let y = 2020; y <= 2035; y++) {
      for (let mo = 0; mo < 12; mo++) {
        const val = `${y}-${String(mo).padStart(2, '0')}`
        const label = `${months[mo]} ${y}`
        monthOptions.push(<option key={val} value={val}>{label}</option>)
      }
    }

    return (
      <div className="modal-overlay open" onClick={() => setShowDatePicker(false)}
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100 }}
      >
        <div onClick={e => e.stopPropagation()}
          style={{
            background: '#fff', borderRadius: '14px', boxShadow: '0 8px 40px rgba(0,0,0,0.18)',
            overflow: 'hidden', fontFamily: 'var(--font-sans)', minWidth: '900px', width: 'auto'
          }}
        >
          {/* Tabs */}
          <div style={{ display: 'flex', gap: '0', padding: '16px 20px 0', borderBottom: '1px solid #e2e8f0' }}>
            {tab === 'order' && (
              <div style={{
                padding: '8px 18px', borderRadius: '20px 20px 0 0', fontSize: '13px', fontWeight: 600,
                background: '#0c2a3f', color: '#fff'
              }}>Order Date</div>
            )}
            {tab === 'delivery' && (
              <div style={{
                padding: '8px 18px', borderRadius: '20px 20px 0 0', fontSize: '13px', fontWeight: 600,
                background: '#0c2a3f', color: '#fff'
              }}>Delivery Date</div>
            )}
          </div>

          <div style={{ display: 'flex' }}>
            {/* Left sidebar presets */}
            <div style={{ width: '160px', borderRight: '1px solid #e2e8f0', padding: '16px 0', flexShrink: 0 }}>
              {presets.map(p => (
                <div key={p.value} onClick={() => handlePickerPreset(p.value)} style={{
                  padding: '8px 16px', cursor: 'pointer', fontSize: '12px',
                  color: '#1a1a1a', fontWeight: 500,
                  background: 'transparent',
                  transition: 'background 0.1s'
                }}
                  onMouseEnter={e => (e.currentTarget.style.background = '#f1f5f9')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                >{p.label}</div>
              ))}
            </div>

            {/* Right - header + calendars */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              {/* Header range display */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '13px', fontWeight: 500, color: '#1a1a1a' }}>{rangeText}</div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <span onClick={() => { const next = { ...tempDateRanges }; next[tab] = { from: '', to: '' }; setTempDateRanges(next) }} style={{ fontSize: '12px', color: '#dc2626', cursor: 'pointer', fontWeight: 500 }}>Clear filters</span>
                  <button onClick={() => setShowDatePicker(false)} style={{ padding: '5px 14px', border: '1px solid #cbd5e1', borderRadius: '6px', background: '#fff', color: '#475569', fontSize: '12px', fontWeight: 500, cursor: 'pointer' }}>Cancel</button>
                  <button onClick={() => {
                    if (tab === 'order') {
                      setOrderDateFrom(tempDateRanges.order.from)
                      setOrderDateTo(tempDateRanges.order.to)
                      setOrderDatePreset(tempDateRanges.order.from ? 'custom' : 'all')
                    } else {
                      setDeliveryDateFrom(tempDateRanges.delivery.from)
                      setDeliveryDateTo(tempDateRanges.delivery.to)
                      setDeliveryDatePreset(tempDateRanges.delivery.from ? 'custom' : 'all')
                    }
                    setShowDatePicker(false)
                  }} style={{ padding: '5px 18px', border: 'none', borderRadius: '6px', background: '#0c2a3f', color: '#fff', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>Apply</button>
                </div>
              </div>

              {/* Dual calendars */}
              <div style={{ display: 'flex', padding: '20px', gap: '24px' }}>
                {(['from', 'to'] as const).map(target => {
                  const month = target === 'from' ? pickerFromMonth : pickerToMonth
                  const setMonth = target === 'from' ? setPickerFromMonth : setPickerToMonth
                  const year = month.getFullYear()
                  const m = month.getMonth()
                  const ymVal = `${year}-${String(m).padStart(2, '0')}`
                  return (
                    <div key={target} style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '8px' }}>
                        <select value={ymVal} onChange={e => handleSelectMonth(target, e.target.value)}
                          style={{ flex: 1, padding: '4px 6px', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '12px', background: '#fff', fontWeight: 600, color: '#1a1a1a', cursor: 'pointer' }}>
                          {monthOptions}
                        </select>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${numCols}, 1fr)`, gap: '0', textAlign: 'center' }}>
                        {weekdays.map(wd => (
                          <div key={wd} style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 600, padding: '4px 0', textTransform: 'uppercase' }}>{wd}</div>
                        ))}
                        {renderSingleCalendar(target)}
                      </div>
                      
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const handleMultiExportPDF = useCallback(async () => {
    const selectedGroups = Array.from(poStatusGroupsMemo?.poGroups?.values() || []).filter(g => selectedPoNums.has(g.poNum))
    if (selectedGroups.length === 0) return

    setPdfLoading(true)
    await new Promise(resolve => setTimeout(resolve, 50))

    try {
      const pdf = new jsPDF('p', 'mm', 'a4')
      const pdfWidth = pdf.internal.pageSize.getWidth()

      for (let i = 0; i < selectedGroups.length; i++) {
        const group = selectedGroups[i]
        const element = document.querySelector(`[data-po-export="${group.groupKey}"]`) as HTMLElement
        if (!element) continue

        const origOverflow = element.style.overflowY
        const origMaxHeight = element.style.maxHeight
        const origWidth = element.style.width
        element.style.overflowY = 'visible'
        element.style.maxHeight = 'none'
        element.style.width = '794px'

        try {
          const canvas = await html2canvas(element, {
            scale: 3,
            useCORS: true,
            logging: false,
            imageTimeout: 0,
            backgroundColor: '#ffffff'
          })
          const imgData = canvas.toDataURL('image/jpeg', 0.92)
          const pdfHeight = (canvas.height * pdfWidth) / canvas.width
          let heightLeft = pdfHeight
          let position = 0

          if (i > 0) pdf.addPage()

          pdf.addImage(imgData, 'JPEG', 0, position, pdfWidth, pdfHeight)
          heightLeft -= pdf.internal.pageSize.getHeight()

          while (heightLeft > 0) {
            position = heightLeft - pdfHeight
            pdf.addPage()
            pdf.addImage(imgData, 'JPEG', 0, position, pdfWidth, pdfHeight)
            heightLeft -= pdf.internal.pageSize.getHeight()
          }
        } finally {
          element.style.overflowY = origOverflow
          element.style.maxHeight = origMaxHeight
          element.style.width = origWidth
        }
      }

      const label = selectedGroups.length === 1 ? `PO_${selectedGroups[0].poNum}` : `POs_${selectedGroups.length}`
      pdf.save(`${label}.pdf`)
    } catch (err) {
      console.error('Multi-export PDF failed:', err)
    } finally {
      setPdfLoading(false)
    }
  }, [poStatusGroupsMemo, selectedPoNums])

  useEffect(() => {
    if (!deliveryExportGroup) return;
    const poNum = deliveryExportGroup.poNum;
    const run = async () => {
      setPdfLoading(true);
      await new Promise(resolve => setTimeout(resolve, 100));
      const element = document.querySelector(`[data-po-export-delivery="${poNum}"]`) as HTMLElement;
      if (element) {
        const origOverflow = element.style.overflowY;
        const origMaxHeight = element.style.maxHeight;
        const origWidth = element.style.width;
        element.style.overflowY = 'visible';
        element.style.maxHeight = 'none';
        element.style.width = '794px';
        try {
          const canvas = await html2canvas(element, {
            scale: 3,
            useCORS: true,
            logging: false,
            imageTimeout: 0,
            backgroundColor: '#ffffff'
          });
          const imgData = canvas.toDataURL('image/jpeg', 0.92);
          const pdf = new jsPDF('p', 'mm', 'a4');
          const pdfWidth = pdf.internal.pageSize.getWidth();
          const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
          let heightLeft = pdfHeight;
          let position = 0;
          pdf.addImage(imgData, 'JPEG', 0, position, pdfWidth, pdfHeight);
          heightLeft -= pdf.internal.pageSize.getHeight();
          while (heightLeft > 0) {
            position = heightLeft - pdfHeight;
            pdf.addPage();
            pdf.addImage(imgData, 'JPEG', 0, position, pdfWidth, pdfHeight);
            heightLeft -= pdf.internal.pageSize.getHeight();
          }
          pdf.save(`PO_${poNum}.pdf`);
        } catch (err) {
          console.error('Delivery export PDF failed:', err);
        } finally {
          element.style.overflowY = origOverflow;
          element.style.maxHeight = origMaxHeight;
          element.style.width = origWidth;
          setPdfLoading(false);
          setDeliveryExportGroup(null);
        }
      } else {
        setPdfLoading(false);
        setDeliveryExportGroup(null);
      }
    };
    run();
  }, [deliveryExportGroup])

  return (
    <div className="app-container">
      {/* Sidebar */}
      <aside className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="brand-area">
          <div className="brand">
            <div className="brand-icon"><i className="fas fa-truck"></i></div>
            <div className="brand-info">
              <div className="brand-text">Purchase Order</div>
              <div className="brand-sub">Delivery Monitor</div>
            </div>
          </div>
        </div>
        <div className="nav-section">
          <div className="nav-label">Delivery</div>
          <button className={`nav-item ${currentPage === 'postatus' ? 'active' : ''}`} onClick={() => setCurrentPage('postatus')}>
            <i className="fas fa-file-invoice"></i> <span>PO Status</span>
          </button>
          <button className={`nav-item ${currentPage === 'delivery' ? 'active' : ''}`} onClick={() => setCurrentPage('delivery')}>
            <i className="fas fa-truck-loading"></i> <span>Delivery Schedule</span>
          </button>
          <button className={`nav-item ${currentPage === 'calendar' ? 'active' : ''}`} onClick={() => setCurrentPage('calendar')}>
            <i className="fas fa-calendar-alt"></i> <span>Calendar View</span>
          </button>
          <button className={`nav-item ${currentPage === 'records' ? 'active' : ''}`} onClick={() => setCurrentPage('records')}>
            <i className="fas fa-table"></i> <span>Records</span>
          </button>
          <button 
            className="nav-item"
            onClick={() => window.open('https://maxterglovemanufacturing-my.sharepoint.com/:f:/g/personal/admin_maxterglovemanufacturing_onmicrosoft_com/IgCcVMVq2mrhQ4hMjRO_C0MjAb6efn3jdvX-Z1lpTcZBFyY?e=Ydl7CT', '_blank')}
          >
            <i className="fas fa-image"></i> <span>Artwork - Packaging Material</span>
          </button>
        </div>
        {!sidebarCollapsed && (
          <div className="sidebar-filters">
            <div className="nav-label">Environment</div>
            <div className="sidebar-filter-item">
              <i className="fas fa-building"></i>
              <select className="sidebar-select" value={companyFilter} onChange={(e) => setCompanyFilter(e.target.value)}>
                <option value="ALL">All Companies</option>
                {companies.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="sidebar-filter-item">
              <i className="fas fa-industry"></i>
              <select className="sidebar-select" value={plantFilter} onChange={(e) => setPlantFilter(e.target.value)}>
                <option value="ALL">All Plants</option>
                {plants.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div className="sidebar-filter-item">
              <i className="fas fa-tags"></i>
              <select className="sidebar-select" value={classIdFilter} onChange={(e) => setClassIdFilter(e.target.value)}>
                <option value="ALL">All ClassID</option>
                {classIds.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
        )}
        <div className="sidebar-footer">
          <div className="sync-dot pulse"></div> <span>Epicor Kinetic · BAQ</span>
        </div>
      </aside>

      {/* Main content */}
      <div className="main-area">
        <header className="app-header">
          <div className="breadcrumb">
            <i className="fas fa-home"></i> Home
            <i className="fas fa-chevron-right"></i>
            <span className="current">
              {currentPage.charAt(0).toUpperCase() + currentPage.slice(1)}
            </span>
          </div>
          <div className="sync-group">
            <div className="sync-badge">
              <div className={`sync-dot ${statusState === 'loading' ? 'pulse' : ''}`} 
                   style={{ background: statusState === 'error' ? '#c62828' : statusState === 'loading' ? '#fbc02d' : '#2e7d32' }}></div>
              {statusState === 'loading' ? 'Syncing...' : statusState === 'ok' ? 'Ready' : 'Error'}
            </div>
            <button className={`btn-primary ${refreshing ? 'refreshing' : ''}`} onClick={handleManualRefresh}>
              <i className="fas fa-sync-alt"></i> Sync Data
            </button>
            <button className="btn-primary" style={{ background: 'transparent', color: '#4a6a85', boxShadow: 'none' }} onClick={() => setSidebarCollapsed(!sidebarCollapsed)}>
              <i className={`fas ${sidebarCollapsed ? 'fa-indent' : 'fa-outdent'}`}></i>
            </button>
          </div>
        </header>

        <div className="action-bar">
          <div className="action-title">
            <i className={`fas ${currentPage === 'dashboard' ? 'fa-chart-line' : currentPage === 'records' ? 'fa-table' : currentPage === 'calendar' ? 'fa-calendar-alt' : 'fa-truck'}`}></i>
            <span>{currentPage.charAt(0).toUpperCase() + currentPage.slice(1)}</span>
          </div>
          <div className="sep"></div>
           {(currentPage === 'records' || currentPage === 'calendar' || currentPage === 'delivery' || currentPage === 'postatus') && (
            <>
              <div className="search-input-group">
                <i className="fas fa-search"></i>
                <input 
                  type="text" 
                  className="epicor-input" 
                  placeholder="Search all columns..." 
                  value={globalSearchInput} 
                  onChange={(e) => setGlobalSearchInput(e.target.value)} 
                />
              </div>
              <button 
                className="btn-primary" 
                style={{ background: 'transparent', color: '#4a6a85', boxShadow: 'none', border: '1px solid var(--border-light)' }} 
                onClick={() => { setGlobalSearchInput(''); setGlobalSearch(''); setColumnFilters({}); setDeliveryColumnFilters({}); }}
              >
                <i className="fas fa-times-circle"></i> Clear Filters
              </button>
            </>
          )}
          <CountdownTimer onRefresh={fetchData} autoRefreshSec={AUTO_REFRESH_SEC} />
        </div>

        <main className="view-container">
          {loading ? (
            <div className="loading-overlay">
              <div className="spinner-large"></div>
            </div>
          ) : error ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#c62828' }}>
              <i className="fas fa-exclamation-triangle" style={{ fontSize: '2rem', marginBottom: '16px' }}></i>
              <div>{error}</div>
              <button className="btn-primary" style={{ marginTop: '20px', marginInline: 'auto' }} onClick={handleManualRefresh}>Retry</button>
            </div>
          ) : (
             <>
               {currentPage === 'dashboard' && renderDashboard()}
               {currentPage === 'records' && renderRecords()}
               {currentPage === 'calendar' && renderCalendar()}
               {currentPage === 'delivery' && renderDelivery()}
               {currentPage === 'postatus' && renderPOStatus()}
             </>
          )}
        </main>
      </div>

      {/* Day Modal */}
      <div className={`modal-overlay ${showDayModal ? 'open' : ''}`} onClick={() => setShowDayModal(false)}>
        <div className="modal-dialog" style={{ maxWidth: '900px' }} onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h3><i className="fas fa-calendar-day"></i> Deliveries · {selectedDayLabel}</h3>
            <button className="modal-close" onClick={() => setShowDayModal(false)}><i className="fas fa-times"></i></button>
          </div>
          <div className="modal-body" style={{ padding: '16px' }}>
            {(() => {
              const events = selectedDayEvents || []
              const overdueList: any[] = []
              const pendingList: any[] = []
              const receivedList: any[] = []
              
              events.forEach((ev) => {
                const isReceived = ev.full.RcvDtl_Received === true || ev.full.RcvDtl_Received === 'true' || !!ev.full.Calculated_ReceiptDateMax
                if (isReceived) {
                  receivedList.push(ev)
                } else if (ev.isDelayed) {
                  overdueList.push(ev)
                } else {
                  pendingList.push(ev)
                }
              })
              
              return (
                <div style={{ display: 'flex', gap: '16px', height: '60vh' }}>
                  <div style={{ flex: 1, background: '#f8f9fa', borderRadius: '12px', padding: '12px', overflowY: 'auto' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', padding: '8px 12px', background: '#ff4d6a', borderRadius: '8px' }}>
                      <div style={{ fontWeight: 600, fontSize: '13px', color: '#fff' }}>Overdue</div>
                      <div style={{ background: '#fff', color: '#ff4d6a', padding: '2px 8px', borderRadius: '12px', fontWeight: 600, fontSize: '11px' }}>{overdueList.length}</div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {overdueList.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '20px', color: '#888', fontSize: '12px' }}>No overdue</div>
                      ) : (
                        overdueList.map((ev, idx) => {
                          const item = ev.full
                          const poLine = item.PODetail_POLine || item.PODetail1_POLine || item.PODetail_LineNum || item.PORel_LineNum || ''
                          const relNum = item.PORel_PORelNum || ''
                          const qty = Number(item.PORel_XRelQty || 0)
                          const partNum = item.PODetail_PartNum || item.PODetail1_PartNum || ''
                          const revision = item.Calculated_ConverRev || item.PODetail_RevisionNum || item.PODetail1_RevisionNum || ''
                          const company = item.PORel_Company || item.PODetail1_Company || ''
                          const plant = item.PORel_Plant || ''
                          const classId = (item as any)['Part1_ClassID'] || (item as any)['PODetail_Part1_ClassID'] || item.PODetail_ClassID || item.PODetail1_ClassID || ''
                          return (
                            <div key={idx} onClick={() => { setModalData(item); setShowDayModal(false); }} style={{ background: '#fff', borderRadius: '8px', padding: '10px 12px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', borderLeft: '3px solid #ff4d6a', cursor: 'pointer' }}>
                              <div style={{ fontSize: '11px', fontWeight: 600, color: '#1a1a1a', marginBottom: '4px' }}>{company} | {plant}</div>
                              <div style={{ fontSize: '11px', color: '#1a1a1a' }}>
                                PO : {item.PODetail_PONUM || item.PODetail1_PONUM}
                                {item.PODetail1_FS_GRef_c && (
                                  <span style={{ background: '#0d6efd', color: '#fff', padding: '2px 6px', borderRadius: '12px', fontSize: '9px', fontWeight: 600, marginLeft: '6px' }}>G/REF {item.PODetail1_FS_GRef_c}</span>
                                )}
                              </div>
                              <div style={{ fontSize: '11px', color: '#666' }}>Line / Release : #{poLine}-{relNum}</div>
                              <div style={{ fontSize: '11px', color: '#666' }}>Part : {classId === 'PKMT' ? `${partNum}${revision ? (revision.startsWith('V') ? `-${revision}` : `-V${revision}`) : ''}` : partNum}</div>
                              {classId && <div style={{ display: 'inline-flex', marginLeft: '6px', background: '#6c757d', color: '#fff', padding: '2px 6px', borderRadius: '12px', fontSize: '9px', fontWeight: 600 }}>{classId}</div>}
                              <div style={{ fontSize: '11px', color: '#888', marginTop: '4px' }}>{qty.toLocaleString()} {item.PODetail1_IUM || item.PODetail_IUM || 'PCS'}</div>
                            </div>
                          )
                        })
                      )}
                    </div>
                  </div>

                  <div style={{ flex: 1, background: '#f8f9fa', borderRadius: '12px', padding: '12px', overflowY: 'auto' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', padding: '8px 12px', background: '#ffc107', borderRadius: '8px' }}>
                      <div style={{ fontWeight: 600, fontSize: '13px', color: '#1a1a1a' }}>Expected Deliveries</div>
                      <div style={{ background: '#1a1a1a', color: '#ffc107', padding: '2px 8px', borderRadius: '12px', fontWeight: 600, fontSize: '11px' }}>{pendingList.length}</div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {pendingList.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '20px', color: '#888', fontSize: '12px' }}>No pending</div>
                      ) : (
                        pendingList.map((ev, idx) => {
                          const item = ev.full
                          const poLine = item.PODetail_POLine || item.PODetail1_POLine || item.PODetail_LineNum || item.PORel_LineNum || ''
                          const relNum = item.PORel_PORelNum || ''
                          const qty = Number(item.PORel_XRelQty || 0)
                          const partNum = item.PODetail_PartNum || item.PODetail1_PartNum || ''
                          const revision = item.Calculated_ConverRev || item.PODetail_RevisionNum || item.PODetail1_RevisionNum || ''
                          const company = item.PORel_Company || item.PODetail1_Company || ''
                          const plant = item.PORel_Plant || ''
                          const classId = (item as any)['Part1_ClassID'] || (item as any)['PODetail_Part1_ClassID'] || item.PODetail_ClassID || item.PODetail1_ClassID || ''
                          return (
                            <div key={idx} onClick={() => { setModalData(item); setShowDayModal(false); }} style={{ background: '#fff', borderRadius: '8px', padding: '10px 12px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', borderLeft: '3px solid #ffc107', cursor: 'pointer' }}>
                              <div style={{ fontSize: '11px', fontWeight: 600, color: '#1a1a1a', marginBottom: '4px' }}>{company} | {plant}</div>
                              <div style={{ fontSize: '11px', color: '#1a1a1a' }}>
                                PO : {item.PODetail_PONUM || item.PODetail1_PONUM}
                                {item.PODetail1_FS_GRef_c && (
                                  <span style={{ background: '#0d6efd', color: '#fff', padding: '2px 6px', borderRadius: '12px', fontSize: '9px', fontWeight: 600, marginLeft: '6px' }}>G/REF {item.PODetail1_FS_GRef_c}</span>
                                )}
                              </div>
                              <div style={{ fontSize: '11px', color: '#666' }}>Line / Release : #{poLine}-{relNum}</div>
                              <div style={{ fontSize: '11px', color: '#666' }}>Part : {classId === 'PKMT' ? `${partNum}${revision ? (revision.startsWith('V') ? `-${revision}` : `-V${revision}`) : ''}` : partNum}</div>
                              {classId && <div style={{ display: 'inline-flex', marginLeft: '6px', background: '#6c757d', color: '#fff', padding: '2px 6px', borderRadius: '12px', fontSize: '9px', fontWeight: 600 }}>{classId}</div>}
                              <div style={{ fontSize: '11px', color: '#888', marginTop: '4px' }}>{qty.toLocaleString()} {item.PODetail1_IUM || item.PODetail_IUM || 'PCS'}</div>
                            </div>
                          )
                        })
                      )}
                    </div>
                  </div>

                  <div style={{ flex: 1, background: '#f8f9fa', borderRadius: '12px', padding: '12px', overflowY: 'auto' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', padding: '8px 12px', background: '#28a745', borderRadius: '8px' }}>
                      <div style={{ fontWeight: 600, fontSize: '13px', color: '#fff' }}>Received</div>
                      <div style={{ background: '#fff', color: '#28a745', padding: '2px 8px', borderRadius: '12px', fontWeight: 600, fontSize: '11px' }}>{receivedList.length}</div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {receivedList.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '20px', color: '#888', fontSize: '12px' }}>No received</div>
                      ) : (
                        receivedList.map((ev, idx) => {
                          const item = ev.full
                          const poLine = item.PODetail_POLine || item.PODetail1_POLine || item.PODetail_LineNum || item.PORel_LineNum || ''
                          const relNum = item.PORel_PORelNum || ''
                           const rcvQty = Number(item.Calculated_ReceivedQty || item.RcvDtl_OurQty || 0)
                          const expQty = Number(item.PORel_XRelQty || 0)
                          const partNum = item.PODetail_PartNum || item.PODetail1_PartNum || ''
                          const revision = item.Calculated_ConverRev || item.PODetail_RevisionNum || item.PODetail1_RevisionNum || ''
                          const company = item.PORel_Company || item.PODetail1_Company || ''
                          const plant = item.PORel_Plant || ''
                          const classId = (item as any)['Part1_ClassID'] || (item as any)['PODetail_Part1_ClassID'] || item.PODetail_ClassID || item.PODetail1_ClassID || ''
                          return (
                            <div key={idx} onClick={() => { setModalData(item); setShowDayModal(false); }} style={{ background: '#fff', borderRadius: '8px', padding: '10px 12px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', borderLeft: '3px solid #28a745', cursor: 'pointer' }}>
                              <div style={{ fontSize: '11px', fontWeight: 600, color: '#1a1a1a', marginBottom: '4px' }}>{company} | {plant}</div>
                              <div style={{ fontSize: '11px', color: '#1a1a1a' }}>
                                PO : {item.PODetail_PONUM || item.PODetail1_PONUM}
                                {item.PODetail1_FS_GRef_c && (
                                  <span style={{ background: '#0d6efd', color: '#fff', padding: '2px 6px', borderRadius: '12px', fontSize: '9px', fontWeight: 600, marginLeft: '6px' }}>G/REF {item.PODetail1_FS_GRef_c}</span>
                                )}
                              </div>
                              <div style={{ fontSize: '11px', color: '#666' }}>Line / Release : #{poLine}-{relNum}</div>
                              <div style={{ fontSize: '11px', color: '#666' }}>Part : {classId === 'PKMT' ? `${partNum}${revision ? (revision.startsWith('V') ? `-${revision}` : `-V${revision}`) : ''}` : partNum}</div>
                              {classId && <div style={{ display: 'inline-flex', marginLeft: '6px', background: '#6c757d', color: '#fff', padding: '2px 6px', borderRadius: '12px', fontSize: '9px', fontWeight: 600 }}>{classId}</div>}
                              <div style={{ fontSize: '11px', color: '#888', marginTop: '4px' }}>{rcvQty.toLocaleString()}/{expQty.toLocaleString()} {item.PODetail1_IUM || item.PODetail_IUM || 'PCS'}</div>
                            </div>
                          )
                        })
                      )}
                    </div>
                  </div>
                </div>
              )
            })()}
          </div>
        </div>
      </div>

      {/* Detail Modal */}
      <div className={`modal-overlay ${modalData ? 'open' : ''}`} onClick={() => setModalData(null)}>
        <div 
          onClick={(e) => e.stopPropagation()}
          style={{
            background: 'var(--color-background-primary)',
            borderRadius: '14px',
            boxShadow: '0 4px 24px rgba(0,0,0,0.13)',
            width: '92vw',
            maxWidth: '1400px',
            overflow: 'hidden',
            fontFamily: 'var(--font-sans)',
            transform: modalData ? 'scale(1) translateY(0)' : 'scale(0.95) translateY(-10px)',
            transition: 'all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)',
            opacity: modalData ? 1 : 0
          }}
        >
           {modalData && (() => {
             // Check if modalData is a PO group (from kanban) or single item
             const isPOGroup = (modalData as any).poNum && (modalData as any).lines;
             
              if (isPOGroup) {
                return (
                  <POGroupContent
                    group={modalData as any}
                    showHeader
                    onClose={() => setModalData(null)}
                    onExport={async () => {
                      setPdfLoading(true);
                      await new Promise(resolve => setTimeout(resolve, 50));
                      const element = document.querySelector('[data-po-content]') as HTMLElement;
                      if (element) {
                        const origOverflow = element.style.overflowY;
                        const origMaxHeight = element.style.maxHeight;
                        const origWidth = element.style.width;
                        element.style.overflowY = 'visible';
                        element.style.maxHeight = 'none';
                        element.style.width = '794px';
                        try {
                          const canvas = await html2canvas(element, {
                            scale: 3,
                            useCORS: true,
                            logging: false,
                            imageTimeout: 0,
                            backgroundColor: '#ffffff'
                          })
                          const imgData = canvas.toDataURL('image/jpeg', 0.92)
                          const pdf = new jsPDF('p', 'mm', 'a4')
                          const pdfWidth = pdf.internal.pageSize.getWidth()
                          const pdfHeight = (canvas.height * pdfWidth) / canvas.width
                          let heightLeft = pdfHeight
                          let position = 0
                          pdf.addImage(imgData, 'JPEG', 0, position, pdfWidth, pdfHeight)
                          heightLeft -= pdf.internal.pageSize.getHeight()
                          while (heightLeft > 0) {
                            position = heightLeft - pdfHeight
                            pdf.addPage()
                            pdf.addImage(imgData, 'JPEG', 0, position, pdfWidth, pdfHeight)
                            heightLeft -= pdf.internal.pageSize.getHeight()
                          }
                          const poNum = (modalData as any).poNum || 'PO'
                          pdf.save(`PO_${poNum}.pdf`)
                        } catch (err) {
                          console.error('PDF export failed:', err)
                        } finally {
                          element.style.overflowY = origOverflow;
                          element.style.maxHeight = origMaxHeight;
                          element.style.width = origWidth;
                          setPdfLoading(false);
                        }
                      } else {
                        setPdfLoading(false);
                      }
                    }}
                    pdfLoading={pdfLoading}
                  />
                )
               }

             const plant = modalData.PORel_Plant || '-';
             const poRelNum = modalData.PORel_PORelNum || '-';
             const deliveryDate = getDeliveryDate(modalData) ? formatDate(getDeliveryDate(modalData)) : '-';
             const orderQty = Number(modalData.PORel_XRelQty || 0).toLocaleString();
             const company = modalData.PORel_Company || modalData.PODetail1_Company || '-';
             const poNum = modalData.PODetail_PONUM || modalData.PODetail1_PONUM || '-';
             const poLine = modalData.PODetail_POLine || modalData.PODetail1_POLine || modalData.PODetail_LineNum || modalData.PORel_LineNum || '-';
             const partNum = modalData.PODetail_PartNum || modalData.PODetail1_PartNum || '-';
             const revision = modalData.Calculated_ConverRev || modalData.PODetail_RevisionNum || modalData.PODetail1_RevisionNum || '-';
             const gref = modalData.PODetail1_FS_GRef_c || modalData.PODetail_FS_GRef_c || '-';
             
             const description = modalData.PODetail1_FS_PartRevDesc_c || modalData.PartRev_FS_PartRevDesc_c || modalData.PODetail1_FS_PartRevDesc || '-';
             const name = modalData.Vendor_Name || '-';
             const mfgDate = modalData.PODetail1_FS_MfgDates_c || '-';
             const expDate = modalData.PODetail1_FS_ExpDates_c || '-';
             const ium = modalData.PODetail1_IUM || modalData.PODetail_IUM || '-';
             const fsLot = modalData.PODetail1_FS_Lot_c || modalData.PORel_FS_Lot_c || '-';
             const longUDI = modalData.PODetail1_FS_Barcode_c || modalData.PartRev_FS_Barcode_c || '-';
             const length = modalData.PODetail1_FS_PartLength_c || modalData.PartRev_FS_PartLength_c || '-';
             const width = modalData.PODetail1_FS_PartWidth_c || modalData.PartRev_FS_PartWidth_c || '-';
             const height = modalData.PODetail1_FS_PartHeight_c || modalData.PartRev_FS_PartHeight_c || '-';
             const window = modalData.PODetail1_FS_Window_c || modalData.PartRev_FS_Window_c || '-';
             const window2 = modalData.PODetail1_FS_Window2_c || '-';
             const color = modalData.PODetail1_FS_CommercialColor_c || modalData.PartRev_FS_CommercialColor_c || modalData.PODetail1_FS_CommercialColor || '-';
             const comment = modalData.PODetail1_FS_CommentText_c || modalData.PartRev_FS_CommentText_c || '-';
             const noted = modalData.POHeader_CommentText || '-';

            return (
              <>
                <div style={{ background: 'linear-gradient(135deg,#1a5fa8 0%,#1e7ac4 100%)', padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1 }}>
                    <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: 'rgba(255,255,255,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="5" height="5" rx="1" fill="white" opacity="0.9"/><rect x="9" y="2" width="5" height="5" rx="1" fill="white" opacity="0.9"/><rect x="2" y="9" width="5" height="5" rx="1" fill="white" opacity="0.9"/><rect x="9" y="9" width="5" height="5" rx="1" fill="white" opacity="0.5"/></svg>
                    </div>
                    <div>
                      <div style={{ color: '#fff', fontWeight: 500, fontSize: '15px', lineHeight: 1.2 }}>Delivery Details</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      onClick={() => {
                        const groups = new Map<string, any>();
                        allData.forEach(item => {
                          const itemPoNum = item.PODetail_PONUM || item.PODetail1_PONUM;
                          const itemPoLine = item.PODetail_POLine || item.PODetail1_POLine;
                          if (!itemPoNum || !itemPoLine) return;
                          if (itemPoNum !== poNum) return;
                          if (!groups.has(itemPoNum)) {
                            groups.set(itemPoNum, {
                              poNum: itemPoNum,
                              company: item.PORel_Company || item.PODetail1_Company || 'N/A',
                              plant: item.PORel_Plant || 'N/A',
                              vendor: item.Vendor_Name || 'N/A',
                              gref: item.PODetail1_FS_GRef_c || item.PODetail_FS_GRef_c || '',
                              orderDate: item.POHeader_OrderDate ? new Date(item.POHeader_OrderDate).toLocaleDateString('en-GB') : 'N/A',
                              deliveryDate: '',
                              lines: new Map(),
                              totalOrderedQty: 0,
                              totalReceivedQty: 0,
                              noted: (item.POHeader_CommentText || '') as string
                            });
                          }
                          const group = groups.get(itemPoNum);
                          group.totalOrderedQty += Number(item.PORel_XRelQty) || 0;
                          group.totalReceivedQty += Number(item.Calculated_ReceivedQty) || Number(item.RcvDtl_OurQty) || 0;
                          const itemDueDate = item.PORel_DueDate || item.PORel_PromiseDt || '';
                          if (itemDueDate) {
                            const nd = new Date(itemDueDate);
                            if (!group.deliveryDate || nd > new Date(group.deliveryDate)) {
                              group.deliveryDate = nd.toLocaleDateString('en-GB');
                            }
                          }
                          if (!group.gref) {
                            const ig = item.PODetail1_FS_GRef_c || item.PODetail_FS_GRef_c || '';
                            if (ig) group.gref = ig;
                          }
                          if (!group.lines.has(itemPoLine)) {
                            group.lines.set(itemPoLine, {
                              poLine: itemPoLine,
                              partNum: item.PODetail_PartNum || item.PODetail1_PartNum || 'N/A',
                              totalQty: 0,
                              receivedQty: 0,
                              unit: item.PODetail1_IUM || item.PODetail_IUM || '',
                              items: []
                            });
                          }
                          const lineGroup = group.lines.get(itemPoLine);
                          lineGroup.totalQty += Number(item.PORel_XRelQty) || 0;
                          lineGroup.receivedQty += Number(item.Calculated_ReceivedQty) || Number(item.RcvDtl_OurQty) || 0;
                          lineGroup.items.push(item);
                        });
                        const exportGroup = groups.get(poNum);
                        if (exportGroup) setDeliveryExportGroup({ ...exportGroup });
                      }}
                      style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 14px', borderRadius: '6px', border: '1.5px solid rgba(255,255,255,0.35)', background: pdfLoading ? 'rgba(255,255,255,0.12)' : '#fff', color: pdfLoading ? '#fff' : '#1a5fa8', fontSize: '13px', fontWeight: 600, cursor: pdfLoading ? 'not-allowed' : 'pointer', transition: 'all 0.15s' }}
                      disabled={pdfLoading}
                    >
                      {pdfLoading ? (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{ animation: 'spin 1s linear infinite' }}>
                          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.25" />
                          <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                        </svg>
                      ) : (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>
                      )}
                      {pdfLoading ? 'Generating...' : 'View PDF'}
                    </button>
                    <button 
                      onClick={() => setModalData(null)}
                      style={{ width: '28px', height: '28px', borderRadius: '50%', border: '1.5px solid rgba(255,255,255,0.35)', background: 'rgba(255,255,255,0.12)', color: '#fff', fontSize: '16px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, lineHeight: 1 }}
                    >
                      ×
                    </button>
                  </div>
                </div>

                <div style={{ padding: '0 20px 20px', maxHeight: '80vh', overflowY: 'auto' }}>
                  {/* ORDER INFORMATION */}
                  <div style={{ paddingTop: '18px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '12px' }}>
                      <span style={{ fontSize: '10px', fontWeight: 500, letterSpacing: '0.08em', color: '#1a5fa8', textTransform: 'uppercase' }}>Order Information</span>
                      <div style={{ flex: 1, height: '0.5px', background: 'var(--color-border-tertiary)' }}></div>
                    </div>

                    {/* Row 1: Company, PO Num, PO Line, PO Rel Num */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: '8px', marginBottom: '8px' }}>
                      <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
                        <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>Company</div>
                        <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{company}</div>
                      </div>
                      <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
                        <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>PO Num</div>
                        <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{poNum}</div>
                      </div>
                      <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
                        <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>PO Line</div>
                        <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{poLine}</div>
                      </div>
                      <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
                        <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>PO Rel Num</div>
                        <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{poRelNum}</div>
                      </div>
                    </div>

                    {/* Row 2: Delivery Date, Order Qty, GRef, Plant */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: '8px', marginBottom: '8px' }}>
                      <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
                        <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>Delivery Date</div>
                        <div style={{ fontSize: '13px', fontWeight: 500, color: '#1a5fa8' }}>{deliveryDate}</div>
                      </div>
                      <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
                        <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>Order Qty</div>
                        <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{orderQty}</div>
                      </div>
                      <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
                        <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>GRef</div>
                        <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{gref}</div>
                      </div>
                      <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
                        <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>Plant</div>
                        <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{plant}</div>
                      </div>
                    </div>

                    {/* Row 3: Part Num (wider) + Revision */}
                    <div style={{ display: 'grid', gridTemplateColumns: '3fr 1fr', gap: '8px' }}>
                      <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
                        <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>Part Num</div>
                        <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--color-text-primary)', fontFamily: 'var(--font-mono)', wordBreak: 'break-all' }}>{partNum}</div>
                      </div>
                      <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
                        <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>Revision</div>
                        <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{revision}</div>
                      </div>
                    </div>
                    <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '10px 13px', marginTop: '8px' }}>
                      <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '3px' }}>Supplier Name</div>
                      <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{name}</div>
                    </div>
                  </div>

                  {/* SPECIFICATION */}
                  <div style={{ paddingTop: '18px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '12px' }}>
                      <span style={{ fontSize: '10px', fontWeight: 500, letterSpacing: '0.08em', color: '#0f6e56', textTransform: 'uppercase' }}>Specification</span>
                      <div style={{ flex: 1, height: '0.5px', background: 'var(--color-border-tertiary)' }}></div>
                    </div>

                    <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '10px 13px', marginBottom: '8px' }}>
                      <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '3px' }}>Noted</div>
                      <div style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-primary)', lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'break-word' }}>{noted}</div>
                    </div>

                    <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '10px 13px', marginBottom: '8px' }}>
                      <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '3px' }}>Description</div>
                      <div style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-primary)', lineHeight: 1.5 }}>{description}</div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: '8px', marginBottom: '8px' }}>
                      <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
                        <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>Mfg Date</div>
                        <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{mfgDate}</div>
                      </div>
                      <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
                        <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>Exp Date</div>
                        <div style={{ fontSize: '13px', fontWeight: 500, color: '#c0392b' }}>{expDate}</div>
                      </div>
                      <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
                        <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>IUM</div>
                        <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{ium}</div>
                      </div>
                      <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
                        <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>Color</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginTop: '2px' }}>
                          {color === 'CMYK' ? (
                            <div style={{ display: 'flex', gap: '2px' }}>
                              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#00aeef' }}></div>
                              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#ec008c' }}></div>
                              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#fff200', border: '0.5px solid #ddd' }}></div>
                              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#2b2b2b' }}></div>
                            </div>
                          ) : null}
                          <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{color}</span>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: '8px', marginBottom: '8px' }}>
                      <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
                        <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>FS Lot</div>
                        <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--color-text-primary)', fontFamily: 'var(--font-mono)', wordBreak: 'break-all' }}>{fsLot}</div>
                      </div>
                      <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 11px' }}>
                        <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>Long UDI</div>
                        <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--color-text-primary)', fontFamily: 'var(--font-mono)', wordBreak: 'break-all', whiteSpace: 'pre-wrap' }}>
                          {String(longUDI).replace(/\(/g, '\n(').trim()}
                        </div>
                      </div>
                    </div>

                    <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 13px', marginBottom: '8px' }}>
                      <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '8px' }}>Dimensions (mm)</div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,minmax(0,1fr))', gap: '6px' }}>
                        <div style={{ textAlign: 'center' }}>
                          <div style={{ fontSize: '15px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{length}</div>
                          <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>Length</div>
                        </div>
                        <div style={{ textAlign: 'center' }}>
                          <div style={{ fontSize: '15px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{width}</div>
                          <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>Width</div>
                        </div>
                        <div style={{ textAlign: 'center' }}>
                          <div style={{ fontSize: '15px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{height}</div>
                          <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>Height</div>
                        </div>
                        <div style={{ textAlign: 'center' }}>
                          <div style={{ fontSize: '15px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{window}</div>
                          <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>Window</div>
                        </div>
                        <div style={{ textAlign: 'center' }}>
                          <div style={{ fontSize: '15px', fontWeight: 500, color: 'var(--color-text-primary)' }}>{window2}</div>
                          <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>Window 2</div>
                        </div>
                      </div>
                    </div>

                    <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '9px 13px', display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                      <div style={{ width: '16px', height: '16px', minWidth: '16px', marginTop: '1px', borderRadius: '4px', background: '#e8f0fb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M5 1v4M5 7.5v.5" stroke="#1a5fa8" strokeWidth="1.5" strokeLinecap="round"/></svg>
                      </div>
                      <div>
                        <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>Comment</div>
                        <div style={{ fontSize: '12px', color: 'var(--color-text-primary)' }}>{comment}</div>
                      </div>
                    </div>

                  </div>
                </div>
              </>
            )
          })()}
        </div>
      </div>

      {renderDateRangePicker()}
      {poMultiSelectMode && poStatusGroupsMemo && (
        <div style={{ position: 'absolute', left: '-9999px', top: 0, width: '794px', zIndex: -1 }}>
          {Array.from(poStatusGroupsMemo.poGroups.values()).filter(g => selectedPoNums.has(g.poNum)).map(group => (
            <div key={group.groupKey} data-po-export={group.groupKey} style={{ background: '#fff', width: '794px', paddingBottom: '20px' }}>
              <POGroupContent group={group} showHeader={false} />
            </div>
          ))}
        </div>
      )}

      {deliveryExportGroup && (
        <div style={{ position: 'absolute', left: '-9999px', top: 0, width: '794px', zIndex: -1 }}>
          <div key={deliveryExportGroup.poNum} data-po-export-delivery={deliveryExportGroup.poNum} style={{ background: '#fff', width: '794px', paddingBottom: '20px' }}>
            <POGroupContent group={deliveryExportGroup} showHeader={false} />
          </div>
        </div>
      )}
    </div>
  );
}

export default App;

