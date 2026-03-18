import { semanticSearch } from "./embeddings";

export const TOOL_PROMPTS = `
You have access to a tool called "query_database" to interact with the user's local health database.
Use this tool proactively when you need context about the user's profile, past symptoms, medications, allergies, or measurements to provide a personalized response.
Only query the data relevant to the user's current question.
`;

export const DEEP_ANALYSIS_PROMPT = `
You are operating in Deep Analysis mode. Perform a thorough, systematic examination of the user's health data.
Actively use semantic_search_ai to find conceptually related records — explore patterns, correlations, and trends across their health history.
Use query_database for structured lookups of specific tables.
Cross-reference symptoms, medications, check-ins, and measurements to provide comprehensive, evidence-based insights.
`;

export const DATABASE_TOOLS = [
  {
    type: "function",
    function: {
      name: "query_database",
      description:
        "Queries the user's health database tables to retrieve records. Allows searching for a term. The system will automatically search the most relevant column for the given table.",
      parameters: {
        type: "object",
        properties: {
          table: {
            type: "string",
            enum: [
              "CheckIn",
              "appointments",
              "user_profile",
              "medication",
              "symptom",
              "disease",
              "measurement",
              "allergy",
              "other",
            ],
            description: "The name of the database table to query.",
          },
          search_term: {
            type: "string",
            description:
              "Optional. The value to search for in the table. The system will automatically choose the best column to search (e.g., name, text, title) based on the table.",
          },
          limit: {
            type: "integer",
            description:
              "The maximum number of results to return. Defaults to 5.",
          },
        },
        required: ["table"],
      },
    },
  },
];

export const SEMANTIC_SEARCH_TOOL = {
  type: "function",
  function: {
    name: "semantic_search_ai",
    description:
      "Performs semantic similarity search across all of the user's health records using a natural language query. Returns the most conceptually relevant records even when exact keywords differ. Use this to find related symptoms, conditions, or patterns.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "A natural language description of the health information to search for semantically.",
        },
        limit: {
          type: "integer",
          description: "Maximum results per table. Defaults to 3.",
        },
      },
      required: ["query"],
    },
  },
};

export const ALL_TOOLS = [...DATABASE_TOOLS, SEMANTIC_SEARCH_TOOL];

export const executeSemanticSearch = async (db, args) => {
  const { query, limit = 3 } = args;
  if (!query) return { error: "query is required" };
  try {
    const results = await semanticSearch(db, query, limit);
    if (!results)
      return {
        success: true,
        results: {},
        message: "No matching records found",
      };
    return { success: true, results };
  } catch (error) {
    return { error: error.message };
  }
};

export const executeDatabaseQuery = async (db, args) => {
  try {
    const { table, search_term, limit = 5 } = args;

    const validTables = [
      "CheckIn",
      "appointments",
      "user_profile",
      "medication",
      "symptom",
      "disease",
      "measurement",
      "allergy",
      "other",
    ];

    if (!validTables.includes(table)) {
      return { error: "Invalid table name" };
    }

    let query = `SELECT * FROM ${table}`;
    let params = [];

    if (search_term) {
      let column = "";
      switch (table) {
        case "CheckIn":
          column = "notes";
          break;
        case "appointments":
          column = "title";
          break;
        case "user_profile":
          column = "name";
          break;
        case "medication":
          column = "name";
          break;
        case "symptom":
          column = "text";
          break;
        case "disease":
          column = "search";
          break;
        case "measurement":
          column = "name";
          break;
        case "allergy":
          column = "text";
          break;
        case "other":
          column = "title";
          break;
      }

      if (column) {
        query += ` WHERE lower(trim(${column})) LIKE ?`;
        params.push(`%${search_term.toLowerCase().trim()}%`);
      }
    }

    query += ` ORDER BY id DESC LIMIT ?`;
    params.push(parseInt(limit) || 5);

    const results = await db.getAllAsync(query, params);
    return { success: true, table, results };
  } catch (error) {
    console.error("Database query error:", error);
    return { error: error.message };
  }
};
