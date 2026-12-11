import { describe, expect, it } from 'vitest'
import { checkCommand } from './rules.mjs'

const decisions = (commands) => commands.map((cmd) => [cmd, checkCommand(cmd).decision])
const all = (commands, decision) => commands.map((cmd) => [cmd, decision])

describe('checkCommand: push', () => {
  it('allows pushing a feature branch followed by another command mentioning main or -f', () => {
    const commands = [
      'git push -u origin feat/77-x && gh pr create --base main',
      'git push -u origin feat/77-x; gh pr create --base main',
      'git push origin feat/77-x || git switch main',
      'git push origin feat/77-x | grep main',
      'git push origin feat/77-x\ngh pr create --base main',
      'git push origin feat/77-x && rm -f notes.txt',
      'git fetch && git push origin feat/77-x 2>&1 | tail -f',
    ]
    expect(decisions(commands)).toEqual(all(commands, 'allow'))
  })

  it('denies pushing to main, also after or before another command', () => {
    const commands = [
      'git push origin main',
      'git push origin HEAD:main',
      'git push origin feat/77-x:main',
      'pnpm test && git push origin main',
      'pnpm test; git push origin HEAD:main',
      'pnpm test\ngit push origin main',
      'git push origin main;echo done',
      'git push origin main&&echo done',
      'git push origin main | cat',
      'git push origin 2>&1 main',
      'git push origin \\\n  main',
      'git push origin `\r\n  main',
      'git push -o "a;b" origin main',
      "git push -o 'a|b' origin main",
      'git push -o "a\\";b" origin main',
      'git push $(git remote | head -1) main',
      'git push `git remote | head -1` main',
      'bash -c "git push origin main && ls"',
    ]
    expect(decisions(commands)).toEqual(all(commands, 'deny'))
  })

  it('stops splitting at syntax it cannot parse, so nothing slips through', () => {
    const commands = [
      // Nháy lồng trong $() nằm trong nháy kép.
      'git push -o "$(echo "a;b")" origin main',
      'git push -o "$(echo "a;b")" --force',
      'git push "`echo "x|y"`" main',
      'git config --file "$(echo "a;b")" core.hooksPath /dev/null',
      // $'...' cho phép \' bên trong nháy.
      "git push -o $'a\\';b' origin main",
      // Dấu nháy trong comment hoặc heredoc.
      "# it's ready\ngit push -o 'a;b' origin main",
      '# 5" screen\ngit push -o "a;b" origin main',
      "cat <<E\nit's\nE\ngit push -o 'a;b' origin main",
      // ${...} và case có dấu ngăn hoặc ngoặc không theo cặp.
      'git push ${R:-a;b} main',
      'git push origin ${B//|/} --force',
      'git push "${R:-"a;b"}" main',
      'git push $(case x in x) echo origin;; esac) main',
      // Backtick đóng ở cuối dòng không phải ký hiệu nối dòng.
      'x=`date `\necho "`"; git push -o "a;b" origin main',
    ]
    expect(decisions(commands)).toEqual(all(commands, 'deny'))
  })

  it('still splits the commands that come before such syntax', () => {
    const commands = [
      'git push -u origin feat/x && gh pr create --base main --body "$(cat <<\'EOF\'\nit\'s done\nEOF\n)"',
      'git push origin feat/x && echo "${HOME}" main',
      'git push origin feat/lower-case && gh pr create --base main # open PR',
    ]
    expect(decisions(commands)).toEqual(all(commands, 'allow'))
  })

  it('denies force push', () => {
    const commands = [
      'git push --force',
      'git push -f origin feat/77-x',
      'git push --force-with-lease origin feat/77-x',
      'git add . && git push origin feat/77-x --force',
      'git push -o "a;b" --force',
      'git push origin feat/77-x \\\n  --force',
    ]
    expect(decisions(commands)).toEqual(all(commands, 'deny'))
  })
})

describe('checkCommand: core.hooksPath', () => {
  it('allows reading the value', () => {
    const commands = [
      'git config --get core.hooksPath',
      'git config --local --get core.hooksPath',
      'git config --show-origin --get-all core.hooksPath',
      'git config --get core.hooksPath && git status',
      'echo "$(git config --get core.hooksPath)"',
    ]
    expect(decisions(commands)).toEqual(all(commands, 'allow'))
  })

  it('denies setting or removing the value', () => {
    const commands = [
      'git config core.hooksPath /dev/null',
      'git config --local core.hooksPath ""',
      'git config --unset core.hooksPath',
      'git config --unset-all core.hooksPath',
      'git config --global --add core.hooksPath x',
      'git config --get core.hooksPath && git config --unset core.hooksPath',
      'echo "$(git config --get core.hooksPath; git config core.hooksPath x)"',
    ]
    expect(decisions(commands)).toEqual(all(commands, 'deny'))
  })
})

describe('checkCommand: other rules', () => {
  it('still applies inside a chain of commands', () => {
    expect(checkCommand('cd apps/worker && npx wrangler deploy --env production').decision).toBe(
      'deny',
    )
    expect(checkCommand('ls | grep -E "a|b" .env').decision).toBe('deny')
    expect(checkCommand('rm -rf .;ls').decision).toBe('deny')
    expect(checkCommand('cd apps/worker && npx wrangler deploy').decision).toBe('ask')
  })

  it('does not combine words from separate commands', () => {
    expect(checkCommand('npx wrangler deploy && echo --env production').decision).toBe('ask')
    expect(checkCommand('cat README.md && ls .env.example').decision).toBe('allow')
  })
})
