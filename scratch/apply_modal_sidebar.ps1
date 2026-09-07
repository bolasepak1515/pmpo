$path = "c:\Users\Nazirul Farizaha\OneDrive\Documents\Project Digitalize\deliveryversion2\pmpo\src\App.tsx"
$content = Get-Content $path -Raw

# 1. PO Group Modal - Add Noted field
$notedGroupHtml = @"
                          {group.noted && (
                            <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '10px 13px', marginTop: '10px' }}>
                              <div style={{ fontSize: '10px', color: '#94a3b8', marginBottom: '4px' }}>Noted</div>
                              <div style={{ fontSize: '11px', color: '#1e293b', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', lineHeight: '1.5' }}>{group.noted}</div>
                            </div>
                          )}
"@
$content = $content.Replace("                          {pkmtInfo && (", "$notedGroupHtml`r`n`r`n                          {pkmtInfo && (")

# 2. Single Item Modal - Add noted extraction
$content = $content.Replace("              const comment = modalData.PODetail1_FS_CommentText_c || modalData.PartRev_FS_CommentText_c || '-';", "              const comment = modalData.PODetail1_FS_CommentText_c || modalData.PartRev_FS_CommentText_c || '-';`r`n              const noted = modalData.POHeader_CommentText || '-';")

# 3. Single Item Modal - Add Noted field display
$notedSingleHtml = @"
                    <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '10px 13px', marginBottom: '8px' }}>
                      <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '3px' }}>Noted</div>
                      <div style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-primary)', lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'break-word' }}>{noted}</div>
                    </div>
"@
$content = $content.Replace("                    <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '10px 13px', marginBottom: '8px' }}>`r`n                      <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '3px' }}>Description</div>", "$notedSingleHtml`r`n`r`n                    <div style={{ border: '0.5px solid var(--color-border-tertiary)', borderRadius: '8px', padding: '10px 13px', marginBottom: '8px' }}>`r`n                      <div style={{ fontSize: '10px', color: 'var(--color-text-secondary)', marginBottom: '3px' }}>Description</div>")

Set-Content $path $content -NoNewline
