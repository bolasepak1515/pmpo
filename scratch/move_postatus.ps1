$path = "c:\Users\Nazirul Farizaha\OneDrive\Documents\Project Digitalize\deliveryversion2\pmpo\src\App.tsx"
$content = Get-Content $path -Raw

# Move PO Status button to the top of nav-section
$oldBtn = '          <button className={`nav-item ${currentPage === ''postatus'' ? ''active'' : ''}`} onClick={() => setCurrentPage(''postatus'')}>`r`n            <i className="fas fa-file-invoice"></i> <span>PO Status</span>`r`n          </button>'
$target = '        <div className="nav-section">`r`n          <div className="nav-label">Delivery</div>'

$content = $content.Replace($oldBtn, "")
$content = $content.Replace($target, $target + "`r`n" + $oldBtn)

Set-Content $path $content -NoNewline
