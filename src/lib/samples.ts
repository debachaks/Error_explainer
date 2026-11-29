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

// More samples, added after launch because raters asked for them. Inputs
// only: they don't change the versions, metrics or rules of the experiment.
SAMPLE_ERRORS.push(
  {
    label: "Python: IndentationError",
    text: `  File "grades.py", line 4
    print(f"{name}: {score}")
    ^
IndentationError: expected an indented block after 'for' statement on line 3

# grades.py
scores = {"asha": 91, "ravi": 78}
for name, score in scores.items():
print(f"{name}: {score}")`,
  },
  {
    label: "Java: NullPointerException",
    text: `Exception in thread "main" java.lang.NullPointerException: Cannot invoke "String.length()" because "name" is null
    at Main.greet(Main.java:9)
    at Main.main(Main.java:4)

// Main.java
String name = args.length > 0 ? args[0] : null;
System.out.println("Hello " + name + " (" + name.length() + ")");`,
  },
  {
    label: "Java: index out of bounds",
    text: `Exception in thread "main" java.lang.ArrayIndexOutOfBoundsException: Index 5 out of bounds for length 5
    at Average.main(Average.java:6)

int[] marks = {70, 85, 90, 60, 75};
for (int i = 0; i <= marks.length; i++) {
    total += marks[i];
}`,
  },
  {
    label: "C++: undefined reference",
    text: `/usr/bin/ld: /tmp/ccX1a2b3.o: in function \`main':
main.cpp:(.text+0x1e): undefined reference to \`Calculator::add(int, int)'
collect2: error: ld returned 1 exit status

$ g++ main.cpp -o app`,
  },
  {
    label: "TypeScript: not assignable",
    text: `src/api/user.ts:14:5 - error TS2322: Type 'string | undefined' is not assignable to type 'string'.
  Type 'undefined' is not assignable to type 'string'.

14     email: user.email,
       ~~~~~

interface Profile { id: number; email: string }`,
  },
  {
    label: "React: hooks order",
    text: `Error: Rendered more hooks than during the previous render.
    at updateWorkInProgressHook (react-dom.development.js:15688:13)
    at Cart (Cart.jsx:8:31)

function Cart({ items }) {
  if (items.length === 0) return <p>Empty</p>;
  const [coupon, setCoupon] = useState("");
  ...`,
  },
  {
    label: "Next.js: hydration mismatch",
    text: `Error: Hydration failed because the server rendered text didn't match the client.
+ 29/11/2026, 15:42:07
- 11/29/2026, 3:42:07 PM
    at Footer (app/footer.tsx:5:10)

export function Footer() {
  return <footer>Updated {new Date().toLocaleString()}</footer>;
}`,
  },
  {
    label: "JS: JSON.parse",
    text: `SyntaxError: Unexpected token '<', "<!DOCTYPE "... is not valid JSON
    at JSON.parse (<anonymous>)
    at loadProducts (shop.js:3:27)

const res = await fetch("/api/product");
const data = JSON.parse(await res.text());`,
  },
  {
    label: "Python: ModuleNotFoundError",
    text: `Traceback (most recent call last):
  File "/home/dev/app/main.py", line 1, in <module>
    import requests
ModuleNotFoundError: No module named 'requests'

$ which python
/usr/bin/python3
$ pip --version
pip 24.0 from /home/dev/.venv/lib/python3.12/site-packages/pip (python 3.12)`,
  },
  {
    label: "Pandas: KeyError column",
    text: `KeyError: 'Price'
  File "analysis.py", line 7, in <module>
    df["total"] = df["Price"] * df["qty"]

>>> df.columns
Index(['product', ' price', 'qty'], dtype='object')`,
  },
  {
    label: "Go: nil map",
    text: `panic: assignment to entry in nil map

goroutine 1 [running]:
main.main()
\t/app/main.go:9 +0x2c

var counts map[string]int
for _, w := range words {
    counts[w]++
}`,
  },
  {
    label: "Rust: borrow checker",
    text: `error[E0502]: cannot borrow \`items\` as mutable because it is also borrowed as immutable
 --> src/main.rs:5:9
  |
4 |     let first = &items[0];
  |                  ----- immutable borrow occurs here
5 |         items.push(4);
  |         ^^^^^^^^^^^^^ mutable borrow occurs here
6 |     println!("{}", first);
  |                    ----- immutable borrow later used here`,
  },
  {
    label: "npm: ERESOLVE",
    text: `npm ERR! code ERESOLVE
npm ERR! ERESOLVE unable to resolve dependency tree
npm ERR! Found: react@19.0.0
npm ERR! Could not resolve dependency:
npm ERR! peer react@"^17.0.0 || ^18.0.0" from react-beautiful-dnd@13.1.1`,
  },
  {
    label: "Docker: port in use",
    text: `docker: Error response from daemon: driver failed programming external connectivity on endpoint api (3f9c...): Bind for 0.0.0.0:5432 failed: port is already allocated.

$ docker run -p 5432:5432 postgres:16`,
  },
  {
    label: "Postgres: foreign key",
    text: `ERROR:  insert or update on table "orders" violates foreign key constraint "orders_user_id_fkey"
DETAIL:  Key (user_id)=(42) is not present in table "users".

INSERT INTO orders (user_id, total) VALUES (42, 999);`,
  },
  {
    label: "Kubernetes: CrashLoopBackOff",
    text: `$ kubectl get pods
NAME                   READY   STATUS             RESTARTS      AGE
api-6d4f9c7b8d-xk2lp   0/1     CrashLoopBackOff   5 (40s ago)   4m

$ kubectl logs api-6d4f9c7b8d-xk2lp
Error: Missing required environment variable DATABASE_URL
    at loadConfig (/app/dist/config.js:12:11)`,
  },
);
