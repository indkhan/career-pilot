export type DiffToken = { type: 'same' | 'added' | 'removed'; text: string }

/**
 * Tokenizes a string into words + whitespace, preserving whitespace as tokens.
 * Splitting on /(\s+)/ with a capture group keeps the whitespace tokens.
 */
function tokenize(text: string): string[] {
  return text.split(/(\s+)/).filter((t) => t.length > 0)
}

/**
 * Computes an LCS (longest-common-subsequence) table over two word arrays.
 * O(n*m) time/space — fast enough for paragraph-length CV text.
 */
function buildLCS(a: string[], b: string[]): number[][] {
  const m = a.length
  const n = b.length
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0))
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1])
      }
    }
  }
  return dp
}

/**
 * Backtracks through the LCS table to produce a diff token sequence.
 */
function backtrack(
  dp: number[][],
  a: string[],
  b: string[],
  i: number,
  j: number,
  result: DiffToken[]
): void {
  if (i === 0 && j === 0) return
  if (i === 0) {
    backtrack(dp, a, b, i, j - 1, result)
    result.push({ type: 'added', text: b[j - 1] })
  } else if (j === 0) {
    backtrack(dp, a, b, i - 1, j, result)
    result.push({ type: 'removed', text: a[i - 1] })
  } else if (a[i - 1] === b[j - 1]) {
    backtrack(dp, a, b, i - 1, j - 1, result)
    result.push({ type: 'same', text: a[i - 1] })
  } else if (dp[i - 1][j] >= dp[i][j - 1]) {
    backtrack(dp, a, b, i - 1, j, result)
    result.push({ type: 'removed', text: a[i - 1] })
  } else {
    backtrack(dp, a, b, i, j - 1, result)
    result.push({ type: 'added', text: b[j - 1] })
  }
}

/**
 * Computes a word-level diff between two strings.
 *
 * Returns tokens with type:
 *   - 'same'    → present in both
 *   - 'removed' → only in `before`
 *   - 'added'   → only in `after`
 *
 * The "before" panel renders: same + removed tokens
 * The "after"  panel renders: same + added  tokens
 */
export function computeWordDiff(before: string, after: string): DiffToken[] {
  const a = tokenize(before)
  const b = tokenize(after)
  const dp = buildLCS(a, b)
  const result: DiffToken[] = []
  backtrack(dp, a, b, a.length, b.length, result)
  return result
}
