#!/usr/bin/env bash
# Installs the app on the virtual phone, runs the tests, saves screenshots.
set -u
P=com.isaac.jarviseyes
adb install -r -g app/build/outputs/apk/debug/app-debug.apk
adb install -r -g app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb logcat -c
args=()
# Release builds skip the graded hands so a busy Google never blocks an install
[ -n "${GEMINI_KEY:-}" ] && [ "${GITHUB_REF_NAME:-}" != main ] && args=(-e gemini "$GEMINI_KEY")
adb shell am instrument -w "${args[@]}" $P.test/androidx.test.runner.AndroidJUnitRunner | tee test.txt
mkdir -p shots && adb pull /sdcard/Android/data/$P/files/. shots/ || true
adb logcat -d -s AndroidRuntime:E | tail -40; adb logcat -d -s EYES:I | cut -c1-600
pip install -q pillow > /dev/null 2>&1 || true
python3 - <<'PY' || true
# small copies in the log, so they can be looked at without downloading
import glob, io, base64, os
from PIL import Image
for f in sorted(glob.glob('shots/**/*.png', recursive=True)):
    b = io.BytesIO(); Image.open(f).convert('RGB').save(b, 'JPEG', quality=60)
    t = base64.b64encode(b.getvalue()).decode()
    for i in range(0, len(t), 3000): print('SHOT', os.path.basename(f)[:-4], t[i:i+3000], flush=True)
PY
grep -q "^OK (" test.txt
