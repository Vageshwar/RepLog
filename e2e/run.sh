#!/usr/bin/env bash
# End-to-end test on an Android emulator: ./e2e/run.sh path/to/app.apk
# Moves the device clock, so never point it at a real phone.
set -euo pipefail
apk=$1
out=${E2E_OUTPUT:-e2e-output}
mkdir -p "$out"
here=$(cd "$(dirname "$0")" && pwd)

[[ $(adb shell getprop ro.kernel.qemu | tr -d '\r') == 1 || $(adb shell getprop ro.boot.qemu | tr -d '\r') == 1 ]] ||
  { echo 'Refusing to run: this is not an emulator'; exit 1; }

clock() { adb shell date "$1" >/dev/null; echo "Device clock: $(adb shell date)"; }
trap 'adb logcat -d > "$out/logcat.txt" || true; adb exec-out screencap -p > "$out/last-screen.png" || true' EXIT

adb root
adb wait-for-device
adb shell settings put global auto_time 0
adb shell settings put global auto_time_zone 0
adb install -r "$apk"

clock 010409002027.00   # Monday 4 January 2027, 09:00
maestro test --test-output-dir "$out" "$here/1-first-day.yaml"

clock 010509002027.00   # Tuesday, 09:00
maestro test --test-output-dir "$out" "$here/2-next-day.yaml"

# Cardio is logged and waist isn't due, so tonight's reminder must name weight alone.
clock 010520592027.40   # Tuesday, 20:59:40
echo 'Waiting for the 21:00 reminder'
for _ in $(seq 60); do
  if adb shell dumpsys notification --noredact | grep -F 'Not logged yet: weight.'; then
    echo 'Reminder arrived with the right text'
    exit 0
  fi
  sleep 5
done
echo 'The reminder never arrived'
adb shell dumpsys alarm | grep -A3 com.vageshwar.replog || true
exit 1
