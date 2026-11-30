"""Package the standalone HTML built by package-local.mjs, with no runtime dependencies."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
output = root / "artifacts" / "review"
html = output / "Sunset-Rush.html"
if not html.is_file():
    raise SystemExit("Build the app and run node scripts/package-local.mjs first")
portable = output / "Sunset-Rush-5.0-preview.html"
portable.write_bytes(html.read_bytes())
launcher = '@echo off\r\nstart "" "%~dp0Sunset-Rush-5.0-preview.html"\r\n'
(output / "Play Sunset Rush 5.0-preview.cmd").write_bytes(launcher.encode("ascii"))
help_text = """Sunset Rush 5.0-preview — local review
Game developed by Murad Adnan Khayoon.

فك ضغط الملف كاملًا، ثم افتح Sunset-Rush-5.0-preview.html أو شغّل Play Sunset Rush 5.0-preview.cmd.
من الإعدادات يمكنك تصدير حفظ نسختك السابقة واستيراده هنا.
من المرآب اختر أي سيارة واضغط «تجربة قيادة». الشراء له زر مستقل.
اختر Simcade من الإعدادات، أو جرّبه تلقائيًا في تجارب القيادة.
من روزنامة السباقات اختر الكأس أو تحدي الانجراف أو ضد الساعة أو القيادة الحرة.

Extract the archive and open Sunset-Rush-5.0-preview.html in a WebGL-capable browser.
The browser saves locally. Export a backup in the old game and import it here
to move between file locations or browser profiles. W/A/S/D or arrows drive.
Space applies the handbrake, Shift boosts, C changes view, Esc pauses, and R
recovers. With the manual gearbox, [ and ] shift. The + and − buttons work on touch.
"""
archive = output / "Sunset-Rush-5.0-preview-Windows.zip"
with ZipFile(archive, "w", compression=ZIP_DEFLATED, compresslevel=9) as z:
    z.write(portable, portable.name)
    z.write(output / "Play Sunset Rush 5.0-preview.cmd", "Play Sunset Rush 5.0-preview.cmd")
    z.writestr("PLAY.txt", help_text.encode("utf-8-sig"))
    z.write(root / "LICENSE", "LICENSE.txt")
    z.write(root / "dist" / "THIRD_PARTY_NOTICES.txt", "THIRD_PARTY_NOTICES.txt")
with ZipFile(archive) as z:
    if z.testzip() or z.read(portable.name) != portable.read_bytes():
        raise SystemExit("Portable archive verification failed")
digest = sha256(archive.read_bytes()).hexdigest()
archive.with_suffix(".zip.sha256").write_text(f"{digest}  {archive.name}\n", encoding="ascii")
print(archive.name, archive.stat().st_size, digest)
