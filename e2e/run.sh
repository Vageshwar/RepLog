#!/usr/bin/env bash
# End-to-end test on an Android emulator: ./e2e/run.sh new.apk old.apk
# old.apk is version 0.1.0, so every run also proves that updating keeps people's logs.
# Moves the device clock, so never point it at a real phone.
set -euo pipefail
apk=$1
old=$2
out=${E2E_OUTPUT:-e2e-output}
mkdir -p "$out"
here=$(cd "$(dirname "$0")" && pwd)

[[ $(adb shell getprop ro.kernel.qemu | tr -d '\r') == 1 || $(adb shell getprop ro.boot.qemu | tr -d '\r') == 1 ]] ||
  { echo 'Refusing to run: this is not an emulator'; exit 1; }

clock() { adb shell date "$1" >/dev/null; echo "Device clock: $(adb shell date)"; }
trap 'adb logcat -d > "$out/logcat.txt" || true; adb exec-out screencap -p > "$out/last-screen.png" || true' EXIT

adb root
adb wait-for-device
# A slow emulator's own launcher can freeze and cover the app with a dialog.
adb shell settings put global hide_error_dialogs 1
adb shell settings put global auto_time 0
adb shell settings put global auto_time_zone 0
adb uninstall com.vageshwar.replog || true
adb install "$old"

# Carry on after a failure, so one run reports everything that is wrong.
failed=()
flow() { maestro test --test-output-dir "$out" "$here/$1.yaml" || failed+=("$1"); }

clock 010409002027.00   # Monday 4 January 2027, 09:00
flow 1-old-version
adb install -r "$apk"
flow 2-after-update

clock 010509002027.00   # Tuesday, 09:00
flow 3-next-day

# Cardio is logged and waist isn't due. Food and water were used yesterday, not today.
expected='Not logged yet: weight, food and water.'
# Android may hold a 21:00 reminder for up to an hour, so go to the end of that window.
clock 010522002027.30   # Tuesday, 22:00:30
echo 'Waiting for the 21:00 reminder'
for _ in $(seq 60); do
  if adb shell dumpsys notification --noredact | grep -F "$expected"; then arrived=1; break; fi
  sleep 5
done
if [[ -n ${arrived:-} ]]; then
  echo 'Reminder arrived with the right text'
else
  echo 'The reminder never arrived. Notifications showing:'
  adb shell dumpsys notification --noredact | grep 'Not logged yet' || true
  adb shell dumpsys alarm | grep -A3 com.vageshwar.replog || true
  failed+=(reminder)
fi

adb push "$here/replog-backup.json" /sdcard/Download/replog-backup.json
flow 4-backup
flow 5-fresh-install
if (( ${#failed[@]} )); then echo "Failed: ${failed[*]}"; exit 1; fi
echo 'All end-to-end tests passed'
