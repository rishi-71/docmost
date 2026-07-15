import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema, } from "@modelcontextprotocol/sdk/types.js";
import { listProjects, searchProjects, getProjectById } from "./db.js";
const server = new Server({
    name: "docmost-mcp-server",
    version: "1.0.0",
}, {
    capabilities: {
        tools: {},
    },
});
// Register list of available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
        tools: [
            {
                name: "list_projects",
                description: "List all project titles, IDs, and slug IDs from the Docmost database.",
                inputSchema: {
                    type: "object",
                    properties: {},
                },
            },
            {
                name: "search_projects",
                description: "Search for past projects in Docmost matching a query or keyword in their title or content.",
                inputSchema: {
                    type: "object",
                    properties: {
                        query: {
                            type: "string",
                            description: "The keyword or search query to look for in the project titles or content.",
                        },
                    },
                    required: ["query"],
                },
            },
            {
                name: "get_project_details",
                description: "Retrieve the full text content and details of a specific project page using its unique ID.",
                inputSchema: {
                    type: "object",
                    properties: {
                        id: {
                            type: "string",
                            description: "The unique UUID of the project page.",
                        },
                    },
                    required: ["id"],
                },
            },
        ],
    };
});
// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    try {
        if (name === "list_projects") {
            const projects = await listProjects();
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(projects, null, 2),
                    },
                ],
            };
        }
        else if (name === "search_projects") {
            const query = args?.query;
            if (!query) {
                throw new Error("Missing required argument 'query'");
            }
            const projects = await searchProjects(query);
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(projects, null, 2),
                    },
                ],
            };
        }
        else if (name === "get_project_details") {
            const id = args?.id;
            if (!id) {
                throw new Error("Missing required argument 'id'");
            }
            const project = await getProjectById(id);
            if (!project) {
                return {
                    content: [
                        {
                            type: "text",
                            text: `Project with ID ${id} not found.`,
                        },
                    ],
                    isError: true,
                };
            }
            return {
                content: [
                    {
                        type: "text",
                        text: `Title: ${project.title}\nID: ${project.id}\nSlug: ${project.slug_id}\nLink: ${project.link || "(No link)"}\n\nDescription:\n${project.description || "(No description)"}\n\nKey Features:\n${project.key_features || "(No key features)"}\n\nObjective:\n${project.objective || "(No objective)"}\n\nOutcome:\n${project.outcome || "(No outcome)"}\n\nFull Document Text:\n${project.text_content || "(No text content)"}`,
                    },
                ],
            };
        }
        else {
            throw new Error(`Unknown tool: ${name}`);
        }
    }
    catch (error) {
        return {
            content: [
                {
                    type: "text",
                    text: `Error executing tool '${name}': ${error.message || error}`,
                },
            ],
            isError: true,
        };
    }
});
// Start the server using stdio transport
async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("Docmost MCP Server running on stdio");
}
main().catch((error) => {
    console.error("Fatal error in main:", error);
    process.exit(1);
});
