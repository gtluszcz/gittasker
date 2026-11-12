#!/bin/sh
# Copies the gittasker skills into a project's .agents/skills folder, for
# agents that read skills from there (opencode, for one). Run it again to
# refresh the copies after the skills change.
#
#   sh <gittasker checkout>/plugins/gittasker/copy-skills.sh [project folder]
#
# The project folder defaults to the current one. Afterwards the copies
# match the skills here exactly: a skill added here is added there, and the
# copy of one removed here is removed. Every copy carries a note saying it's
# a copy (the line with MARKER, below), and only folders with that note are
# ever replaced or removed; anything else in .agents/skills is left alone.
set -eu

MARKER='gittasker-skill-copy'
source_dir=$(CDPATH='' cd -- "$(dirname -- "$0")/skills" && pwd -P)
project=${1:-.}

if [ ! -d "$project" ]; then
  echo "copy-skills: no such folder: $project" >&2
  exit 1
fi
target="$(CDPATH='' cd -- "$project" && pwd -P)/.agents/skills"

is_copy() {
  [ -f "$1/SKILL.md" ] && grep -q "$MARKER" "$1/SKILL.md"
}

if [ -e "$target" ] &&
  [ "$(CDPATH='' cd -- "$target" && pwd -P)" = "$source_dir" ]; then
  echo "copy-skills: $target is the skills' own folder, nothing to copy" >&2
  exit 1
fi

# Check everything first, so a refusal changes nothing.
for skill in "$source_dir"/*/; do
  name=$(basename "$skill")
  if [ ! -f "$skill/SKILL.md" ]; then
    echo "copy-skills: $skill has no SKILL.md" >&2
    exit 1
  fi
  if { [ -e "$target/$name" ] || [ -L "$target/$name" ]; } &&
    ! is_copy "$target/$name"; then
    echo "copy-skills: $target/$name exists and isn't a copy made by" \
      "this script; move it away first" >&2
    exit 1
  fi
done

mkdir -p "$target"

# Remove the old copies, also of skills that no longer exist.
for old in "$target"/*/; do
  [ -d "$old" ] || continue
  if is_copy "$old"; then
    rm -rf "${old%/}"
  fi
done

for skill in "$source_dir"/*/; do
  name=$(basename "$skill")
  cp -R "${skill%/}" "$target/$name"
  # The note goes right after the frontmatter, which stays as it is.
  awk -v name="$name" -v marker="$MARKER" '
    { print }
    !done && NR > 1 && /^---[ \t]*$/ {
      print ""
      print "<!-- " marker ": this file is a copy of the `" name "` skill from"
      print "the gittasker repo (https://github.com/gtluszcz/gittasker, in"
      print "plugins/gittasker/skills). Do not edit it here: change the skill"
      print "in gittasker, then refresh every copy by running gittasker'\''s"
      print "plugins/gittasker/copy-skills.sh from this project. -->"
      done = 1
    }
  ' "$skill/SKILL.md" >"$target/$name/SKILL.md"
  if ! is_copy "$target/$name"; then
    echo "copy-skills: $skill/SKILL.md has no frontmatter" >&2
    exit 1
  fi
  echo "copied $name"
done

echo "The skills are in $target"
