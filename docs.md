# Docmost MCP Integration & Proposal Generator

This project integrates a **Docmost** documentation instance with an **MCP (Model Context Protocol) Server** to allow an AI assistant to query past projects/documentation and write tailored project proposals.

## Architecture Overview

```mermaid
graph TD
    User[User] -->|Asks to write a proposal| AI[AI Client / LLM]
    AI -->|Calls MCP tools| MCP[MCP Server]
    MCP -->|Queries database| PG[(PostgreSQL DB)]
    PG -->|Returns page data| MCP
    MCP -->|Returns project details| AI
    AI -->|Generates proposal| User
```

1. **Docmost**: A self-hosted open-source wiki/documentation platform running locally via Docker Compose.
2. **PostgreSQL DB**: Stores Docmost's wiki pages, spaces, and workspace data. In particular, the `pages` table holds the text contents of the documented projects.
3. **MCP Server**: A Node.js/TypeScript application that implements the Model Context Protocol. It connects directly to the PostgreSQL database and exposes tools to search and retrieve page content.
4. **AI Client (e.g. Claude Desktop/Gemini)**: Communicates with the MCP server to fetch matching historical projects and use them to draft new project proposals.

---

## Database Schema (Docmost `pages` table)

Based on the Docmost database schema, the key table containing project descriptions is `pages`. In addition to the default Docmost columns, we migrated the database structure to include structured project fields:
- `id` (UUID): Unique identifier of the page.
- `title` (VARCHAR): The title of the page (e.g., "Automation Expert for Video Generation").
- `slug_id` (VARCHAR): URL-friendly slug.
- `content` (JSONB): Rich-text structured document format (editor JS-like format, generated from project text).
- `text_content` (TEXT): Plain text version of the page content.
- **Custom Fields Added:**
  - `description` (TEXT): Detailed description of the project.
  - `key_features` (TEXT): List of features and technologies.
  - `objective` (TEXT): Clear statement of what the project aimed to achieve.
  - `outcome` (TEXT): Results and business value delivered.
  - `link` (TEXT): URLs (web portals, repos, or file attachments) related to the project.

---

## Planned MCP Tools

The MCP server exposes the following tools to the LLM:

1. **`list_projects`**
   - **Description**: Lists all projects (pages) available in the Docmost database.
   - **Parameters**: None.
   - **Returns**: A list of projects with their `id`, `title`, and `slug_id`.

2. **`search_projects`**
   - **Description**: Searches past projects using full-text search or keyword matching on the `title` and `text_content` fields.
   - **Parameters**:
     - `query` (string, required): The search query or keywords.
   - **Returns**: A list of matching projects with their titles, slugs, and structured content fields.

3. **`get_project_details`**
   - **Description**: Retrieves the full details of a specific project page, including its structured custom fields (description, key features, objective, outcome, and link).
   - **Parameters**:
     - `id` (string, required): The UUID of the page.
   - **Returns**: A formatted report showing the project title, custom fields, and full page text.

---

## Setup and Running

### 1. Prerequisites
- Node.js (v18 or higher recommended, current: v24.11.1)
- PostgreSQL database from the Docmost docker container running on `localhost:5432`

### 2. Build the MCP Server
Inside the `mcp-server` directory, run:
```bash
cd mcp-server
npm install
npm run build
```
This compiles the TypeScript code from `src/` to JavaScript files in `build/`.

### 3. Verify the Database Connection
We've included a test script to check that the server can connect to the database and query the 5 dummy projects. Run:
```bash
node build/test-db.js
```
Expected output:
- "Connection successful!"
- A JSON list of 5 dummy projects fetched from the database.
- A test of search query functionality and single project details retrieval.

### 4. Configure with your AI Client (e.g. Claude Desktop)
Add the following configuration to your client's config file (on Windows, Claude's config file is located at `%APPDATA%\Claude\claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "docmost-mcp": {
      "command": "node",
      "args": [
        "c:/docmost/mcp-server/build/index.js"
      ],
      "env": {
        "DATABASE_URL": "postgresql://docmost:STRONG_DB_PASSWORD@localhost:5432/docmost"
      }
    }
  }
}
```

Make sure the path to `index.js` matches the absolute path of your workspace. Restart the Claude Desktop app after saving the configuration.

### 5. Writing a Project Proposal
Once the MCP server is configured and running, you can ask your AI:
> "We've got a new project for a [describe new project]. Look up our previous works in Docmost and write a proposal for the project mentioning our similar works."

The AI will:
1. Call `list_projects` or `search_projects` to find matches in the Docmost database.
2. Call `get_project_details` to get full tech stacks, challenges overcome, and key features of relevant past projects.
3. Write a professional, tailored proposal referencing these past works.

---

## Setting up on a Clean Client Laptop (Zero Git/TypeScript Build)

If you need to set up this MCP server on a colleague's laptop that does not have Node.js, VS Code, Git, or other tools, follow this step-by-step lightweight guide. Since it is an i3 laptop, we want to avoid running heavy Docker containers or compiling code.

We can achieve this by having their AI client connect directly to **your** database (over the local network) and running a pre-compiled copy of the server.

### Step 1: Install Prerequisites on Client Laptop
1. **Node.js**: Download and install the LTS version of Node.js for Windows from [nodejs.org](https://nodejs.org/). This will allow running the server script.
2. **Claude Desktop**: Download and install the Claude Desktop app from [anthropic.com/claude/desktop](https://anthropic.com/claude/desktop).

### Step 2: Copy the Server Files
You don't need Git or VS Code on their machine. Just copy the **pre-compiled** files from your laptop:
1. Zip the `mcp-server` directory on your laptop. (Make sure the `build` and `node_modules` folders are included in the zip).
2. Transfer the zip file to the client laptop (via USB drive, shared folder, or cloud drive).
3. Unzip it to a simple directory, e.g., `C:\docmost-mcp-server`.

### Step 3: Allow Network Access to PostgreSQL (On Your Host Laptop)
Since their laptop will connect to the database running on your laptop:
1. Find your laptop's **local IP address** in command prompt:
   ```cmd
   ipconfig
   ```
   Look for the IPv4 Address (e.g., `192.168.1.15`).
2. Make sure the Docker container exposes PostgreSQL to your local network. (By default, our `docker-compose.yml` binds `5432:5432` which exposes it to all local network interfaces).
3. (Optional) If they cannot connect, make sure your Windows Defender Firewall allows inbound TCP traffic on port `5432` from local IP addresses.

### Step 4: Configure Claude Desktop on Client Laptop
1. Open the Claude Desktop configuration folder on the client laptop:
   - Press `Win + R`, type `%APPDATA%\Claude` and press Enter.
   - If the folder does not exist, run Claude Desktop once to create it, or create a folder named `Claude` inside `%APPDATA%`.
2. Create or edit `claude_desktop_config.json` inside that directory with the following content:
   ```json
   {
     "mcpServers": {
       "docmost-mcp": {
         "command": "node",
         "args": [
           "C:/docmost-mcp-server/build/index.js"
         ],
         "env": {
           "DATABASE_URL": "postgresql://docmost:STRONG_DB_PASSWORD@YOUR_LAPTOP_IP:5432/docmost"
         }
       }
     }
   }
   ```
   *(Replace `C:/docmost-mcp-server/build/index.js` with the actual path where you unzipped the files on their laptop, and replace `YOUR_LAPTOP_IP` with your actual local IP address).*

### Step 5: Test
Restart Claude Desktop on the client laptop. Click the plug icon 🔌 in the bottom-right corner of the chat input to verify that the `docmost-mcp` tools are active!

---

## Alternative Way A: Single Executable (.exe) + Remote/Local DB (Zero Node.js Required)

This is the cleanest and most lightweight way for a non-technical colleague. **They do not need to install Node.js, and you do not need to copy folders with thousands of `node_modules` files.**

We compile the Node.js project into a single, self-contained Windows executable (`.exe` file).

### Step 1: Package the App on Your Laptop
1. Inside the `mcp-server` directory on your laptop, install the `pkg` packaging tool:
   ```bash
   npm install -g pkg
   ```
2. Build the project first to ensure `build/index.js` is up to date:
   ```bash
   npm run build
   ```
3. Compile it into a single Windows executable:
   ```bash
   pkg . --targets node20-win-x64 --output docmost-mcp-server.exe
   ```
   This will generate a single file `docmost-mcp-server.exe` (approx. 40MB, as it embeds the Node.js runtime inside it).

### Step 2: Copy to Client Laptop
Simply copy that single `docmost-mcp-server.exe` file to their laptop (via USB, email, or Google Drive) and save it to a folder, e.g., `C:\docmost-mcp-server.exe`.

### Step 3: Configure Claude Desktop on Client Laptop
Open their `claude_desktop_config.json` (inside `%APPDATA%\Claude\`) and configure it like this:
```json
{
  "mcpServers": {
    "docmost-mcp": {
      "command": "C:/docmost-mcp-server.exe",
      "env": {
        "DATABASE_URL": "postgresql://docmost:STRONG_DB_PASSWORD@YOUR_LAPTOP_IP:5432/docmost"
      }
    }
  }
}
```
*(Replace `YOUR_LAPTOP_IP` with your local IP address if they are on the same network, or use a cloud database URL like Supabase or Neon if they are remote).*

No Node.js, no `npm install`, and no file clutter needed!

---

## Alternative Way B: Native Local PostgreSQL (No Docker for i3 Laptops)

If the colleague needs to work offline (without connecting to your laptop over the network) and they have a low-spec i3 laptop, **running Docker Desktop is not recommended** because virtualization consumes too much RAM and CPU.

Instead, install PostgreSQL natively on Windows:

### Step 1: Install PostgreSQL Natively on Client Laptop
1. Download the PostgreSQL Windows installer from the official site: [enterprisedb.com/downloads/postgres-postgresql-downloads](https://www.enterprisedb.com/downloads/postgres-postgresql-downloads).
2. Run the installer. Choose PostgreSQL version 15 or 16.
3. During setup:
   - Set password to: `STRONG_DB_PASSWORD`
   - Set port to: `5432`
4. This installs PostgreSQL as a native Windows service, which uses almost no RAM (~30MB) compared to Docker Desktop (~1.5GB to 2GB).

### Step 2: Create the Database & Schema
1. Open **pgAdmin** (installed with PostgreSQL) or run the SQL Shell (psql) on their laptop.
2. Run the following SQL commands to create the database:
   ```sql
   CREATE DATABASE docmost;
   ```
3. Connect to the `docmost` database and create the `pages` table structure:
   ```sql
   CREATE TABLE pages (
       id UUID PRIMARY KEY,
       slug_id VARCHAR(255) NOT NULL,
       title VARCHAR(255),
       content JSONB,
       text_content TEXT,
       space_id UUID NOT NULL,
       workspace_id UUID NOT NULL,
       is_locked BOOLEAN NOT NULL DEFAULT FALSE,
       created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
       updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
       is_base BOOLEAN NOT NULL DEFAULT FALSE,
       base_schema_version INTEGER NOT NULL DEFAULT 0,
       description TEXT,
       key_features TEXT,
       objective TEXT,
       outcome TEXT,
       link TEXT
   );
   ```

### Step 3: Insert the Project Data
Export your database pages or write a simple script to seed their local PostgreSQL database with the 14 projects.

### Step 4: Run the MCP Server Locally
Copy the pre-compiled `docmost-mcp-server.exe` (from Alternative Way A) to their laptop and configure Claude Desktop to connect locally:
```json
{
  "mcpServers": {
    "docmost-mcp": {
      "command": "C:/docmost-mcp-server.exe",
      "env": {
        "DATABASE_URL": "postgresql://postgres:STRONG_DB_PASSWORD@localhost:5432/docmost"
      }
    }
  }
}
```
This runs everything 100% locally on their i3 laptop offline, without any heavy Docker overhead!



