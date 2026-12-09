#!/usr/bin/env bash
# Shared by scripts/fly/stedio-fly and scripts/gcp/stedio-gcp (PM-796): the website's tester install files and the
# checks run after every website deploy. Sourced, never run. The caller defines say, die, WEB_URL, BUILDS_INSTALL and
# OLD_WEB_HOST.

# Stages the tester install files (newest IPA and APK, their page with this site's address, install/latest.json) into
# <stage dir>. Prints a warning and stages nothing when the builds folder is missing.
stage_install() { # <stage dir>
  local stage="$1"
  rm -rf "$stage"; mkdir -p "$stage"
  if [ -d "$BUILDS_INSTALL" ]; then
    # Only the newest IPA and its page; the address inside them becomes this site's.
    cp -L "$BUILDS_INSTALL"/index.html "$BUILDS_INSTALL"/manifest.plist "$stage"/
    local ipa; ipa="$(grep -o '[^/]*\.ipa' "$stage/manifest.plist" | head -1)"
    [ -n "$ipa" ] && cp -L "$BUILDS_INSTALL/$ipa" "$stage"/
    sed -i '' "s#https://$OLD_WEB_HOST#$WEB_URL#g" "$stage/index.html" "$stage/manifest.plist"
    # Never indexed, whatever the site-wide setting (Guy, 29 Nov 2026, PM-663): the page gets its own robots meta tag
    # (the header comes from apps/web next.config.ts). Never block it in robots.txt instead: crawlers would not see this.
    perl -0pi -e 's/(<head\b[^>]*>)/$1<meta name="robots" content="noindex, nofollow">/i unless /<meta\s+name="robots"/i' "$stage/index.html"
    grep -Eqi '<meta name="robots" content="noindex, ?nofollow"' "$stage/index.html" || die "the install page has no noindex, nofollow robots meta tag"
    # The newest Android APK (PM-218), named stedio-<version>-<build>.apk; the highest build number wins.
    local apk; apk="$(cd "$BUILDS_INSTALL" && ls stedio-*-*.apk 2>/dev/null | sed -E 's/^stedio-[0-9.]+-([0-9]+)\.apk$/\1 &/' | sort -n | tail -1 | cut -d' ' -f2)"
    [ -n "$apk" ] && cp -L "$BUILDS_INSTALL/$apk" "$stage"/
    write_latest_json "$stage" "$ipa" "$apk"
    say "install files staged: $(ls "$stage" | tr '\n' ' ')"
  else
    echo "WARN   $BUILDS_INSTALL not found: the website goes up without the tester install page"
  fi
}

write_latest_json() { # <stage dir> <ipa name> <apk name>
  python3 - "$1" "${2:-}" "$BUILDS_INSTALL/release.json" "${3:-}" <<'PY'
import json, re, sys
stage, ipa, release, apk = sys.argv[1:5]
android = None
a = re.fullmatch(r"stedio-(\d+\.\d+\.\d+)-(\d+)\.apk", apk)
if a:
    android = {"build": int(a.group(2)), "version": a.group(1)}
build = version = None
m = re.fullmatch(r"stedio-(\d+\.\d+\.\d+)-(\d+)\.ipa", ipa)
if m:
    version, build = m.group(1), int(m.group(2))
else:
    try:
        with open(release) as f:
            r = json.load(f)
        b = r.get("build")
        if isinstance(b, str) and b.isdigit():
            b = int(b)
        if isinstance(b, int) and not isinstance(b, bool) and b > 0:
            build, version = b, r.get("version") if isinstance(r.get("version"), str) else None
    except (OSError, ValueError, AttributeError):
        pass
if build is None and android is None:
    print("WARN   no build number in the IPA name or release.json: no latest.json, the API uses STEADY_APP_LATEST_BUILD")
    sys.exit(0)
out = {"build": build, "version": version}
if android:
    out["android"] = android
with open(f"{stage}/latest.json", "w") as f:
    json.dump(out, f)
    f.write("\n")
print(f"latest build published: {build} ({version or 'version unknown'})")
if android:
    print(f"latest Android build published: {android['build']} ({android['version']})")
PY
}

# The install page and builds open only behind a personal install link (PM-674): after each website deploy, the public
# addresses of the staged files (and the old page) must not serve them, as anyone sees them through Cloudflare. A 200
# here is usually an old copy in Cloudflare's cache: purge those URLs.
check_install_closed() {
  local stage="$1" f code bad=""
  for f in index.html manifest.plist $(cd "$stage" 2>/dev/null && ls *.ipa *.apk 2>/dev/null); do
    code="$(curl -sS -m 30 --retry 3 --retry-delay 5 -o /dev/null -w '%{http_code}' "$WEB_URL/install/$f")" || { bad+=" $f(unreachable)"; continue; }
    case "$code" in 404|307|308) ;; *) bad+=" /install/$f($code)" ;; esac
  done
  [ -z "$bad" ] || die "public install files still answer:$bad. Purge these URLs in Cloudflare and check again"
  say "install files closed: only personal install links open them"
}

# The install guide and install page are never indexed (PM-663): after each website deploy, every address answers
# X-Robots-Tag noindex, nofollow and each page has the robots meta tag, as Google sees it (through Cloudflare).
check_never_indexed() {
  local paths="/en/get /en/get/iphone /en/get/android" p h body bad=""
  [ "$1" = with-install ] && paths="/install /install/index.html $paths"
  h="$(mktemp)"; body="$(mktemp)"
  for p in $paths; do
    # -L: since PM-674 /install answers a redirect to the neutral /en/get page, which must say noindex too.
    curl -sSL -m 30 --retry 5 --retry-delay 5 --retry-all-errors -D "$h" -o "$body" "$WEB_URL$p" || { bad+=" $p(unreachable)"; continue; }
    grep -Eqi '^x-robots-tag: *noindex, *nofollow' "$h" || bad+=" $p(header)"
    grep -Eqi '<meta name="robots" content="noindex, ?nofollow"' "$body" || bad+=" $p(meta)"
  done
  rm -f "$h" "$body"
  [ -z "$bad" ] || die "not noindex:$bad. If an old copy is cached, purge these URLs in Cloudflare"
  say "never indexed: $paths answer noindex, nofollow"
}
