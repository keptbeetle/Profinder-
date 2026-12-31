import { metrics } from '../shared/ratings.js'

const ids = metrics.map(m => m.id)
const columns = ids.flatMap(id => [id, id + 'Note']).concat('course', 'comment')
const reviewFields = ['id', ...columns, 'published_at AS publishedAt'].join(', ')
const reviewWithFaculty = reviewFields + ', faculty_id AS facultyId'
const total = ids.map(id => 'coalesce(' + id + ', 0)').join(' + ')
const votes = ids.map(id => '(' + id + ' IS NOT NULL)').join(' + ')
const metricFields = ids.map(id => `avg(${id}) AS ${id}Average, count(${id}) AS ${id}Count,
  count(nullif(${id}Note, '')) AS ${id}Comments`).join(', ')
const pageSize = 12

// A generated average gives each reviewer equal weight, even if they skip fields.
// Maintain small directory totals in the same write transaction as each rating.
const schema = `
  CREATE TABLE IF NOT EXISTS faculty_reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    faculty_id TEXT NOT NULL, visitor_id TEXT NOT NULL,
    ${ids.map(id => `${id} INTEGER CHECK(${id} BETWEEN 1 AND 5), ${id}Note TEXT NOT NULL DEFAULT ''`).join(',\n')},
    course TEXT NOT NULL DEFAULT '', comment TEXT NOT NULL DEFAULT '', published_at TEXT NOT NULL,
    rating REAL GENERATED ALWAYS AS (1.0 * (${total}) / nullif((${votes}), 0)) STORED,
    UNIQUE(faculty_id, visitor_id)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS faculty_page ON faculty_reviews(faculty_id, id DESC);
  CREATE INDEX IF NOT EXISTS faculty_visitor ON faculty_reviews(visitor_id);
  CREATE INDEX IF NOT EXISTS faculty_recent ON faculty_reviews(published_at DESC, id DESC);
  CREATE TABLE IF NOT EXISTS rating_totals (
    faculty_id TEXT PRIMARY KEY, points REAL NOT NULL, votes INTEGER NOT NULL
  ) STRICT;
  CREATE TRIGGER IF NOT EXISTS rating_add AFTER INSERT ON faculty_reviews BEGIN
    INSERT INTO rating_totals VALUES (new.faculty_id, coalesce(new.rating,0), new.rating IS NOT NULL)
      ON CONFLICT(faculty_id) DO UPDATE SET points = points + excluded.points, votes = votes + excluded.votes;
  END;
  CREATE TRIGGER IF NOT EXISTS rating_edit AFTER UPDATE ON faculty_reviews BEGIN
    UPDATE rating_totals SET points = points - coalesce(old.rating,0) + coalesce(new.rating,0),
      votes = votes - (old.rating IS NOT NULL) + (new.rating IS NOT NULL) WHERE faculty_id = old.faculty_id;
  END;
  CREATE TRIGGER IF NOT EXISTS rating_remove AFTER DELETE ON faculty_reviews BEGIN
    UPDATE rating_totals SET points = points - coalesce(old.rating,0),
      votes = votes - (old.rating IS NOT NULL) WHERE faculty_id = old.faculty_id;
  END;
  CREATE TABLE IF NOT EXISTS profinder_migrations (version INTEGER PRIMARY KEY);
`

export async function initializeReviews(query, executeSchema) {
  if ((await query("SELECT name FROM sqlite_master WHERE name='profinder_migrations'")).length &&
      (await query('SELECT version FROM profinder_migrations WHERE version=2')).length) return
  const old = (await query('PRAGMA table_info(reviews)')).map(column => column.name)
  const legacy = ids.map(id => old.includes(id) ? id : old.includes('extra_ratings') ? `json_extract(extra_ratings, '$.${id}')` : 'NULL')
  const migrate = old.length ? `
    INSERT OR IGNORE INTO faculty_reviews (id, faculty_id, visitor_id, ${ids.join(',')}, course, comment, published_at)
      SELECT id, faculty_id, visitor_id, ${legacy.join(',')}, course, comment, published_at
      FROM reviews WHERE NOT EXISTS (SELECT 1 FROM profinder_migrations WHERE version=2);` : ''
  await executeSchema(`BEGIN IMMEDIATE;
    ${schema}
    ${migrate}
    INSERT OR IGNORE INTO profinder_migrations VALUES (2);
    COMMIT;`)
}

export function makeReviewStore(query) {
  async function rankings() {
    const rows = await query('SELECT faculty_id, votes AS count, points / votes AS average FROM rating_totals WHERE votes > 0')
    return Object.fromEntries(rows.map(({faculty_id, ...row}) => [faculty_id, row]))
  }

  async function score(facultyId) {
    const [row] = await query(`SELECT count(rating) AS count, avg(rating) AS average, count(nullif(comment,'')) AS comments,
      ${metricFields} FROM faculty_reviews WHERE faculty_id = ?`, [facultyId])
    return {
      count: row.count, average: row.average, comments: row.comments,
      metrics: Object.fromEntries(ids.map(id => [id, {
        count: row[id+'Count'], average: row[id+'Average'], comments: row[id+'Comments'],
      }])),
    }
  }

  async function page(facultyId, before, field) {
    const note = ids.includes(field) ? field + 'Note' : 'comment'
    const condition = before == null ? '' : 'AND id < ?'
    const args = before == null ? [facultyId] : [facultyId, before]
    const rows = await query(`SELECT id, ${note} AS comment, ${ids.includes(field) ? field : 'rating'} AS rating,
      course, published_at AS publishedAt FROM faculty_reviews
      WHERE faculty_id = ? AND ${note} <> '' ${condition} ORDER BY id DESC LIMIT ?`, [...args, pageSize + 1])
    const reviews = rows.slice(0, pageSize)
    return { reviews, nextBefore: rows.length > pageSize ? reviews.at(-1).id : null }
  }

  return {
    score, page, rankings,
    async community() {
      const [stats, recent] = await Promise.all([
        rankings(),
        query(`SELECT ${reviewWithFaculty} FROM faculty_reviews ORDER BY published_at DESC, id DESC LIMIT 6`),
      ])
      return { stats, recent }
    },
    ownReviews: visitorId => query(`SELECT ${reviewWithFaculty} FROM faculty_reviews
      WHERE visitor_id = ? ORDER BY published_at DESC, id DESC`, [visitorId]),
    async profile(facultyId, visitorId, field) {
      const [firstPage, [mine], summary] = await Promise.all([
        page(facultyId, null, field),
        query(`SELECT ${reviewFields} FROM faculty_reviews WHERE faculty_id = ? AND visitor_id = ?`, [facultyId, visitorId]),
        score(facultyId),
      ])
      return { ...firstPage, mine: mine ?? null, score: summary }
    },
    async save(facultyId, visitorId, patch) {
      const fields = columns.filter(key => Object.hasOwn(patch, key))
      const [review] = await query(`
        INSERT INTO faculty_reviews (faculty_id, visitor_id, published_at, ${fields.join(', ')})
        VALUES (?, ?, ?, ${fields.map(() => '?').join(', ')})
        ON CONFLICT (faculty_id, visitor_id) DO UPDATE SET published_at = excluded.published_at,
          ${fields.map(key => key + ' = excluded.' + key).join(', ')}
        RETURNING ${reviewFields}
      `, [facultyId, visitorId, new Date().toISOString(), ...fields.map(key => patch[key])])
      return review
    },
    remove: (facultyId, visitorId) => query('DELETE FROM faculty_reviews WHERE faculty_id = ? AND visitor_id = ?', [facultyId, visitorId]),
  }
}
