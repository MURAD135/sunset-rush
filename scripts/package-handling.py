"""Bundle the isolated GT preview. No user files, tests or telemetry are included."""
import sys
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
dynamic = "--dynamic" in sys.argv
out = root / "artifacts" / ("dynamic" if dynamic else "handling")
archive = out / ("Sunset-Rush-Dynamic-Windows.zip" if dynamic else "Sunset-Rush-GT-Windows.zip")
guide = """Sunset Rush 5.0    GT / Golden Coast
Murad Adnan Khayoon

فكّ الضغط ثم افتح Play GT.cmd للتجربة أو Handling Lab.cmd للمختبر.
اختر Sport أو Arcade أو Simulation أو Legacy من قائمة البداية ثم اضغط العب الآن.
في المختبر افتح Handling Lab من أعلى القائمة، واضبط السيارة وقارن نتائج الجاف والمبتل.
لرؤية أثر التغييرات أثناء اللعب أغلق اللوحة واضغط العب الآن. يخفي F2 القراءات ويظهرها.
التقدم في هذه النسخة مؤقت ومنفصل. لا تستورد حفظك الأساسي للتجربة.
يمكن فتح ملفات HTML مباشرة في متصفح حديث يدعم WebGL.

WASD / arrows    Drive
Space            Handbrake
C                Camera
Esc              Pause
R                Recover
F2               Live instruments in Handling Lab
"""
files = ["Play GT.cmd", "Handling Lab.cmd", "Sunset-Rush-Handling.html", "Handling-Lab.html"]
if dynamic:
    guide = guide.replace("Sport", "Dynamic / Sport").replace("Pause", "Pause and switch handling mode")
    if (out / "Compare.html").exists():
        files.append("Compare.html")
        files.extend(f"{stage}-{view}.jpg" for stage in ["before", "after"] for view in ["drive", "coast", "gt", "hud"])
with ZipFile(archive, "w", compression=ZIP_DEFLATED, compresslevel=9) as pack:
    for filename in files:
        pack.write(out / filename, filename)
    pack.writestr("PLAY.txt", guide.encode("utf-8-sig"))
    for filename in ["LICENSE", "ASSET_LICENSES.md", "docs/THIRD_PARTY_NOTICES.md"]:
        pack.write(root / filename, Path(filename).name)
with ZipFile(archive) as pack:
    if pack.testzip() or any(pack.read(f) != (out / f).read_bytes() for f in files):
        raise RuntimeError("Portable build verification failed")
digest = sha256(archive.read_bytes()).hexdigest()
archive.with_suffix(".zip.sha256").write_text(f"{digest}  {archive.name}\n", encoding="ascii")
print(archive.name, archive.stat().st_size, digest)
