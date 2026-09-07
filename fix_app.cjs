const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8').split('\n');
const replacement = `          {[
            { title: 'Overdue', icon: 'fa-exclamation-triangle', data: overduePOs, color: '#ff4d6a' },
            { title: 'In Progress', icon: 'fa-clock', data: inProgressPOs, color: '#ffc107' },
            { title: 'Completed', icon: 'fa-check-circle', data: completedPOs, color: '#28a745' }
          ].map(col => (
            <div key={col.title} style={{ flex: 1, background: '#f8f9fa', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', padding: '12px 16px', background: '#0c2a3f', borderRadius: '8px' }}>
                <div style={{ fontWeight: 600, fontSize: '15px', color: '#fff' }}>
                  <i className={'fas ' + col.icon} style={{ marginRight: '8px' }}></i>{col.title}
                </div>
                <div style={{ background: '#fff', color: '#0c2a3f', padding: '4px 12px', borderRadius: '20px', fontWeight: 600, fontSize: '13px' }}>
                  {col.data.length}
                </div>
              </div>
              <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {col.data.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '40px 20px', color: '#94a3b8', fontSize: '13px' }}>
                    No POs in this category
                  </div>
                ) : col.data.map(group => {
                  const poPercentage = group.totalOrderedQty > 0 ? Math.min(Math.round((group.totalReceivedQty / group.totalOrderedQty) * 100), 100) : 0;
                  const radius = 20;
                  const circumference = 2 * Math.PI * radius;
                  const strokeDasharray = ((poPercentage / 100) * circumference) + ' ' + circumference;
                  return (
                    <div key={group.poNum} onClick={() => setModalData(group.lines.values().next().value.items[0])} style={{ background: '#fff', borderRadius: '8px', padding: '12px 14px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', border: '1px solid #eee', borderLeft: '4px solid ' + col.color, cursor: 'pointer', position: 'relative' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: '14px', fontWeight: 600, color: '#1a1a1a', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            PO {group.poNum}
                            {group.gref && <span style={{ background: '#0d6efd', color: '#fff', padding: '2px 6px', borderRadius: '12px', fontSize: '9px', fontWeight: 600 }}>G/REF {group.gref}</span>}
                          </div>
                          <div style={{ fontSize: '11px', color: '#666', marginBottom: '4px' }}>{group.company} | {group.plant}</div>
                          <div style={{ fontSize: '11px', color: '#666', marginBottom: '8px' }}>Vendor: {group.vendor}</div>
                          <div style={{ fontSize: '11px', color: '#666', marginBottom: '8px' }}>Order Date: {group.orderDate}</div>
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
                              <span>Line {line.poLine} - {line.partNum}</span>
                              <span style={{ fontWeight: 600 }}>{line.receivedQty.toLocaleString()} / {line.totalQty.toLocaleString()} PCS</span>
                            </div>
                            <div style={{ height: '6px', background: '#f0f0f0', borderRadius: '3px', overflow: 'hidden', border: '1px solid #e0e0e0' }}>
                              <div style={{ height: '100%', width: percentage + '%', background: percentage >= 100 ? '#28a745' : percentage > 0 ? '#ffc107' : '#cbd5e1', borderRadius: '3px', transition: 'width 0.3s' }}></div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="debug-bar" style={{ marginTop: '20px' }}>
          <i className="fas fa-info-circle"></i> PO Status: {companyFilter} · {plantFilter} · {classIdFilter} · Unique PO+Line: {poGroups.size} (Overdue: {overduePOs.length}, In Progress: {inProgressPOs.length}, Completed: {completedPOs.length})
        </div>
      </div>
    )`.split('\n');

content.splice(1837, 1907 - 1837 + 1, ...replacement);
fs.writeFileSync('src/App.tsx', content.join('\n'));
