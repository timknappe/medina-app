import { OPENROUTER_API_KEY, EMBEDDING_MODEL } from "../Components/constants";

const VEC_TABLE_MAP = {
  CheckIn: "vec_checkin",
  medication: "vec_medication",
  symptom: "vec_symptom",
  disease: "vec_disease",
  allergy: "vec_allergy",
  other: "vec_other",
  therapy: "vec_therapy",
};

export const generateEmbedding = async (text) => {
  const response = await fetch("https://openrouter.ai/api/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: EMBEDDING_MODEL, input: text }),
  });
  if (!response.ok) throw new Error(`Embedding API error: ${response.status}`);
  const data = await response.json();
  return data.data[0].embedding;
};

export const storeEmbedding = async (db, table, rowId, embedding) => {
  const vecTable = VEC_TABLE_MAP[table];
  if (!vecTable) return;
  await db.runAsync(
    `INSERT OR REPLACE INTO ${vecTable}(rowid, embedding) VALUES (?, ?)`,
    [rowId, JSON.stringify(embedding)],
  );
};

export const buildEmbeddingText = (table, data) => {
  switch (table) {
    case "CheckIn":
      return `Daily check-in. Mood: ${data.mood}/5. Sleep: ${data.hoursOfSleep} hours, quality ${data.qualityOfSleep}/5. Notes: ${data.notes || "none"}`;
    case "medication":
      return `Medication: ${data.name}, ${data.amount} ${data.unit}`;
    case "symptom":
      return `Symptom: ${data.text}. Severity: ${data.severity}/10`;
    case "disease":
      return `Condition: ${data.search}. ${data.details || ""}`;
    case "allergy":
      return `Allergy: ${data.text}. Severity: ${data.severity}/10`;
    case "measurement":
      return `Measurement: ${data.name} = ${data.value} ${data.unit}`;
    case "other":
      return `${data.title}: ${data.details || ""}`;
    case "therapy":
      return `Therapy: ${data.therapyType || "general"} with ${data.therapistName || "therapist"}. ${data.sessionDuration ? `${data.sessionDuration} min sessions.` : ""} ${data.notes || ""}`;
    default:
      return JSON.stringify(data);
  }
};

export const semanticSearch = async (db, queryText, limitPerTable = 3) => {
  let queryEmbedding;
  try {
    queryEmbedding = await generateEmbedding(queryText);
  } catch (error) {
    console.warn("Semantic search embedding failed:", error);
    return null;
  }

  const embeddingJson = JSON.stringify(queryEmbedding);
  const results = {};

  const targets = [
    { vec: "vec_checkin", table: "CheckIn" },
    { vec: "vec_medication", table: "medication" },
    { vec: "vec_symptom", table: "symptom" },
    { vec: "vec_disease", table: "disease" },
    { vec: "vec_allergy", table: "allergy" },
    { vec: "vec_other", table: "other" },
    { vec: "vec_therapy", table: "therapy" },
  ];

  for (const { vec, table } of targets) {
    try {
      const matches = await db.getAllAsync(
        `SELECT rowid, distance FROM ${vec} WHERE embedding MATCH ? AND k = ? ORDER BY distance`,
        [embeddingJson, limitPerTable],
      );
      if (matches.length > 0) {
        const ids = matches.map((m) => m.rowid);
        const rows = await db.getAllAsync(
          `SELECT * FROM ${table} WHERE id IN (${ids.map(() => "?").join(",")})`,
          ids,
        );
        if (rows.length > 0) results[table] = rows;
      }
    } catch {
      // No embeddings for this table yet, skip silently
    }
  }

  return Object.keys(results).length > 0 ? results : null;
};
