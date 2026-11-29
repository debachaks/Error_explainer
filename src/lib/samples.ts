// Real-world errors raters can try if they don't have one handy, so one
// person can comfortably rate three or four answers.
export const SAMPLE_ERRORS: { label: string; text: string }[] = [
  {
    label: "React: undefined.map",
    text: `TypeError: Cannot read properties of undefined (reading 'map')
    at UserList (UserList.jsx:14:23)
    at renderWithHooks (react-dom.development.js:16305:18)

// UserList.jsx
const [users, setUsers] = useState();
...
return <ul>{users.map(u => <li key={u.id}>{u.name}</li>)}</ul>;`,
  },
  {
    label: "Python: KeyError",
    text: `Traceback (most recent call last):
  File "app.py", line 12, in <module>
    print(config["database"]["host"])
KeyError: 'database'

# config.json
{ "db": { "host": "localhost", "port": 5432 } }`,
  },
  {
    label: "Node: ESM import",
    text: `node:internal/modules/cjs/loader:1228
  throw err;
SyntaxError: Cannot use import statement outside a module
    at internalCompileFunction (node:internal/vm:76:18)
    at wrapSafe (node:internal/modules/cjs/loader:1283:20)

// index.js
import express from "express";`,
  },
  {
    label: "CORS blocked",
    text: `Access to fetch at 'http://localhost:8000/api/items' from origin 'http://localhost:3000' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.`,
  },
  {
    label: "Git: rejected push",
    text: `! [rejected]        main -> main (fetch first)
error: failed to push some refs to 'github.com:me/app.git'
hint: Updates were rejected because the remote contains work that you do not
hint: have locally.`,
  },
  {
    label: "SQL: column ambiguous",
    text: `ERROR:  column reference "id" is ambiguous
LINE 1: SELECT id, name FROM users JOIN orders ON users.id = orders.user_id;
               ^`,
  },
];
