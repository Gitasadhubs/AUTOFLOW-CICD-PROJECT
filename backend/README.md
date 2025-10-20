# AutoFlow Backend Server

This directory contains the Express.js server that powers the AutoFlow application. It handles communication with the GitHub API to create workflow files and triggers manual deployments.

## Prerequisites

- [Node.js](https://nodejs.org/) (version 18 or higher recommended)
- [npm](https://www.npmjs.com/) (usually comes with Node.js)

## Getting Started

Follow these steps to get the backend server up and running on your local machine.

### 1. Navigate to the Backend Directory

From the root of the project, open your terminal and change into this directory:

```bash
cd backend
```

### 2. Install Dependencies

Once you are inside the `backend` directory, run the following command to install all the necessary packages defined in `package.json`:

```bash
npm install
```

This will create a `node_modules` folder containing all the required libraries like Express, Axios, and CORS.

### 3. Start the Server

You can start the server in two ways:

**For development (recommended):**
This command uses `nodemon` to automatically restart the server whenever you make changes to a file.

```bash
npm run dev
```

**For production:**
This command runs the server directly with `node`.

```bash
npm start
```

### 4. Verify the Server is Running

Once you've started the server, you should see a message in your terminal:

```
Server is listening on port 5000
```

You can also verify it's running by opening your web browser and navigating to [http://localhost:5000](http://localhost:5000). You should see a JSON response:

```json
{
  "message": "AutoFlow Backend is running!"
}
```

If you see this message, your backend is set up correctly and is ready to receive requests from the frontend application.
