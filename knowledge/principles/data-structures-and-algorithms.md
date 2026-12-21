---
title: "Data Structures, Algorithms & Big-O Complexity Selection"
category: principle
tags:
  [
    principles,
    dsa,
    algorithms,
    data-structures,
    big-o,
    hash-map,
    trees,
    graphs,
    dynamic-programming,
    performance,
  ]
summary: "Practical Data Structures & Algorithms decision guide covering Big-O complexity, arrays vs linked lists, O(1) hash indexing, deque/stack discipline, sorting & binary search, balanced trees & heaps, graph traversals/shortest-paths/DAG/MST, and Dynamic Programming."
isCore: false
patterns:
  - patternName: "Asymptotic Big-O Selection & Cache-Friendly Contiguous Arrays Over Linked Lists"
    classification: DSA & Complexity Practice
    problemSignals:
      [
        "choosing Big-O time space complexity for growing dataset",
        "pointer-chasing linked list hurting CPU cache locality instead of contiguous array",
        "nested subarray scan replaceable by two-pointer or sliding-window pass",
        "singly doubly circular linked list overhead in application code",
      ]
    whenToUse: "Evaluate worst-case and amortized Big-O time/space complexity before coding on unbounded inputs, default to cache-friendly contiguous arrays/slices/vectors over pointer-chasing linked lists, and collapse nested subarray scans into O(n) Two-Pointer or Sliding-Window passes."
    stopRule: "Reserve Doubly Linked Lists (+ Hash Map) strictly for genuine O(1) arbitrary mid-list splices such as LRU caches—never default to linked lists for general iteration or append workloads."
  - patternName: "Hash Map & Hash Set Indexing Over Nested O(n^2) Scans"
    classification: DSA & Complexity Practice
    problemSignals:
      [
        "nested array find or includes inside loop causing O(n^2) join",
        "slow repeated duplicate or membership lookup over linear list",
        "in-memory join between two collections scanning full array per item",
        "hash table collision load factor or HashDoS key vulnerability",
      ]
    whenToUse: "Index lookup collections once into a Hash Map (`Map`, `dict`, `HashMap`) or Hash Set (`Set`, `set`, `HashSet`) to turn O(n * m) nested `.find()` / `.includes()` scans into O(n + m) linear passes with O(1) average lookup."
    stopRule: "Do not allocate a Hash Map for tiny fixed lists (n <= 10) scanned once, and bound untrusted user keys against hash-flooding (HashDoS) in public endpoints."
  - patternName: "O(1) Deque / Ring-Buffer Queues & Iterative Explicit Stacks"
    classification: DSA & Complexity Practice
    problemSignals:
      [
        "using Array.shift() or list.pop(0) as FIFO queue causing O(n) dequeue per step",
        "deep recursive tree or graph traversal risking call stack overflow",
        "BFS queue loop degrading from O(V + E) to O(V^2) due to array front removal",
        "LIFO undo redo or bracket expression parsing with explicit stack",
      ]
    whenToUse: "Use a true O(1) amortized FIFO queue (native `collections.deque`, `VecDeque`, `ArrayDeque`, or head-index/ring-buffer queue in JS/TS) instead of `Array.shift()` / `list.pop(0)`, and replace unbounded recursion on deep trees/graphs (> 10,000 nodes) with an explicit LIFO Stack."
    stopRule: "Keep simple recursion when tree depth is provably bounded (for example, balanced O(log n) trees or small config ASTs) so code stays clear without manual frame-stack noise."
  - patternName: "Standard-Library Sorting, Overflow-Safe Binary Search & Non-Comparative Sorts"
    classification: DSA & Complexity Practice
    problemSignals:
      [
        "hand-rolling bubble sort selection sort insertion sort or quicksort in production",
        "repeated linear search on large static sorted array instead of binary search",
        "binary search midpoint (low + high) / 2 integer overflow bug",
        "sorting bounded small-range integers where counting sort or radix sort runs linear",
      ]
    whenToUse: "Use battle-tested standard-library sorts (Timsort, Pdqsort, Introsort via `toSorted`, `slices.SortFunc`, `sort_unstable_by`) for O(n log n) ordering, reserve Counting/Radix Sort for profiled bounded-integer hot paths, and use overflow-safe Binary Search (`low + Math.floor((high - low) / 2)`) for O(log n) lookups on sorted arrays or monotonic predicates."
    stopRule: "Never sort an array solely to perform a single lookup—a single O(n) linear scan is faster than O(n log n) sort + O(log n) binary search."
  - patternName: "Balanced Search Trees (AVL / B-Tree), Tree Traversals & Heap Top-K Selection"
    classification: DSA & Complexity Practice
    problemSignals:
      [
        "unbalanced BST degenerating to O(n) worst case on sorted input",
        "needing ordered range query floor ceiling or sorted iteration via AVL or BTreeMap",
        "sorting entire huge stream in O(n log n) just to take top-k items instead of heap",
        "choosing pre-order in-order post-order DFS vs level-order BFS tree traversal",
      ]
    whenToUse: "Use self-balancing ordered structures (stdlib `BTreeMap` / `TreeMap` / AVL / Red-Black trees) for O(log n) ordered range queries and floor/ceiling lookups, pick explicit Pre-order/In-order/Post-order/Level-order traversals for tree transforms, and use a Min/Max-Heap Priority Queue for O(n log k) streaming Top-K selection."
    stopRule: "Never hand-roll AVL or Red-Black rotation code in application services when a standard-library ordered map or database B-Tree index already exists."
  - patternName: "Graph Representations & Shortest-Path Selector (BFS vs Dijkstra vs Bellman-Ford vs Floyd-Warshall)"
    classification: DSA & Complexity Practice
    problemSignals:
      [
        "choosing adjacency list vs adjacency matrix for sparse graph memory blowup",
        "graph shortest path on unweighted vs weighted vs negative edge weights",
        "running Dijkstra on graph with negative edge weights producing wrong paths",
        "all-pairs shortest path Floyd-Warshall vs single-source BFS or Bellman-Ford",
      ]
    whenToUse: "Represent sparse graphs with an Adjacency List (O(V + E) space) rather than an O(V^2) Adjacency Matrix, and select shortest-path algorithms strictly by edge constraints: BFS for unweighted graphs, Dijkstra + Min-Heap for non-negative weights, Bellman-Ford for negative weights or negative-cycle detection, and Floyd-Warshall only for small dense all-pairs graphs."
    stopRule: "Never run Dijkstra when edges can have negative weights, and never allocate an O(V^2) Adjacency Matrix or run O(V^3) Floyd-Warshall on sparse graphs with thousands of vertices."
  - patternName: "DAG Topological Sort, Cycle Detection, Disjoint Set (Union-Find) & Minimum Spanning Trees"
    classification: DSA & Complexity Practice
    problemSignals:
      [
        "dependency graph cycle detection or DAG build task topological sort ordering",
        "Kahn in-degree BFS or 3-color DFS cycle detection in directed graph",
        "dynamic network connectivity checks using Disjoint Set Union-Find",
        "minimum spanning tree Kruskal vs Prim or network capacity max flow",
      ]
    whenToUse: "Order DAG build steps, migrations, or module dependencies via Kahn's in-degree BFS or 3-color DFS Topological Sort (rejecting cycles cleanly), track dynamic connected components with path-compressed Union-Find, and use Kruskal's (sparse/edge-sorted) or Prim's (dense/priority-queue) for Minimum Spanning Trees and Edmonds-Karp for capacity max-flow routing."
    stopRule: "Do not re-run full graph DFS per edge insertion to check connectivity when a Disjoint Set (Union-Find) answers connected queries in near-O(1) amortized time."
  - patternName: "Dynamic Programming (Memoization / Tabulation), Greedy Proofs & NP-Hard Complexity Bounds"
    classification: DSA & Complexity Practice
    problemSignals:
      [
        "exponential O(2^n) naive recursion recomputing overlapping subproblems",
        "converting recursive Fibonacci knapsack or edit distance into memoization or tabulation",
        "assuming greedy local optimum works without exchange-property proof",
        "NP-hard traveling salesman TSP or combinatorial optimization hanging production endpoint",
      ]
    whenToUse: "Eliminate exponential O(2^n) recomputation on overlapping subproblems via Top-Down Memoization or Bottom-Up Tabulation (with rolling-array space compression), verify the Greedy choice property before skipping DP, and recognize NP-Hard problems (Traveling Salesman, set cover, bin packing) early to enforce strict input size caps or bounded heuristics."
    stopRule: "Never expose an unbounded exponential O(2^n) or factorial O(n!) solver to user-controlled input sizes without a hard N limit, timeout budget, or approximation heuristic."
---

# Data Structures, Algorithms & Big-O Complexity Selection

Grounded in the complete Data Structures & Algorithms curriculum (Big-O complexity, Arrays, Linked Lists, Stacks, Queues, Hash Tables, Sorting, Searching, Trees/BST/AVL/Heaps, Graphs/Shortest Paths/DAG/MST/Max-Flow, and Dynamic Programming) and translated into **production engineering decisions** that eliminate silent $O(n^2)$ / $O(2^n)$ bottlenecks while obeying YAGNI.

## 1. Big-O Time/Space Complexity & Contiguous Arrays vs Linked Lists

Always estimate worst-case and amortized growth before writing loops over user- or database-sized collections:

| Big-O Class        | Typical Pattern                                                | Safe Input Scale (Interactive Request)  |
| ------------------ | -------------------------------------------------------------- | --------------------------------------- |
| `O(1)`             | Array index, Hash Map/Set lookup, ring-buffer push/pop         | Unlimited                               |
| `O(log n)`         | Binary Search, balanced BST / B-Tree / Heap push/pop           | Billions                                |
| `O(n)`             | Single pass, Two-Pointer, Sliding Window, BFS/DFS (`O(V + E)`) | Millions                                |
| `O(n log n)`       | Stdlib Merge/Timsort/Pdqsort, Dijkstra, Kruskal                | Hundreds of thousands                   |
| `O(n^2)`           | Nested loops, Bubble/Selection/Insertion Sort                  | Small fixed sets (`n <= 500`) only      |
| `O(2^n)` / `O(n!)` | Naive overlapping recursion, brute-force TSP / subsets         | Strictly capped (`n <= 20` / `n <= 10`) |

- **Contiguous Arrays Over Linked Lists:** Modern CPUs prefetch sequential cache lines. Contiguous Arrays/Slices/Vectors beat Singly, Doubly, and Circular Linked Lists on almost every real-world workload. Reserve Doubly Linked Lists (+ Hash Map) strictly for specialized `O(1)` mid-list splice structures such as an LRU cache.
- **Two-Pointer & Sliding Window:** Replace nested `O(n^2)` contiguous-subarray or sorted-pair scans with two monotonic indices moving in `O(n)` time and `O(1)` extra space.

## 2. Hash Tables (Hash Map & Hash Set) Over Nested O(n^2) Scans

The #1 algorithmic performance bug in production code is calling `.find()` or `.includes()` inside a loop over another array (`O(n * m)`). Index the lookup collection once into a `Map` or `Set` to run in `O(n + m)`:

```ts
const usersById = new Map(users.map((user) => [user.id, user]));
const enrichedOrders = orders.map((order) => ({
  ...order,
  customerName: usersById.get(order.customerId)?.name ?? "Unknown",
}));
```

- **Collisions, Load Factor & HashDoS:** Hash tables achieve `O(1)` average time via chaining or open addressing while keeping load factor bounded, but degrade to `O(n)` under adversarial hash collisions—always bound untrusted key counts and sizes at public API boundaries.

## 3. Stacks (LIFO) & Queues / Deques (FIFO) Without O(n) Front-Shift Traps

- **Ban `Array.shift()` / `list.pop(0)` in Loops:** Removing index `0` from a dynamic array shifts every remaining element (`O(n)` per dequeue), silently turning an `O(V + E)` BFS or task queue into `O(V^2)`. Use a native deque (`collections.deque`, `VecDeque`, `ArrayDeque`) or an `O(1)` head-index / ring-buffer queue in TypeScript/JavaScript:

```ts
export class IndexQueue<T> {
  private readonly items: T[] = [];
  private head = 0;

  public enqueue(item: T): void {
    this.items.push(item);
  }

  public dequeue(): T | undefined {
    if (this.head >= this.items.length) {
      return undefined;
    }
    const next = this.items[this.head];
    this.head += 1;
    if (this.head > 64 && this.head * 2 >= this.items.length) {
      this.items.splice(0, this.head);
      this.head = 0;
    }
    return next;
  }

  public get size(): number {
    return this.items.length - this.head;
  }
}
```

- **Explicit LIFO Stack Over Deep Recursion:** Use an explicit array stack (`push`/`pop`) for undo/redo history, delimiter/AST parsing, and DFS over deep trees or graphs (`> 10,000` nodes) so production inputs never crash with `RangeError: Maximum call stack size exceeded`.

## 4. Sorting & Searching: Stdlib Timsort/Pdqsort, Binary Search & Counting/Radix Sort

- **Know the Tradeoffs, Call the Standard Library:**
  - `O(n^2)` Bubble, Selection, and Insertion Sort are educational baselines (Insertion Sort is only used internally by hybrid sorts on tiny `n <= 16` partitions).
  - `O(n log n)` Merge Sort (stable, `O(n)` space) and Quick Sort (average `O(n log n)` in-place, `O(n^2)` worst case on bad pivots) are already fused into production standard libraries (Timsort, Pdqsort, Introsort)—always call `toSorted`, `slices.SortFunc`, or `sort_unstable_by` instead of hand-rolling sorting loops.
  - Non-comparative **Counting Sort** (`O(n + k)`) and **Radix Sort** (`O(d * (n + b))`) beat `O(n log n)` only on profiled hot paths with tightly bounded integer keys.
- **Linear vs Overflow-Safe Binary Search:** Use Linear Search (`O(n)`) for unsorted or one-off scans. Use Binary Search (`O(log n)`) on sorted arrays or monotonic feasibility predicates (`canShipWithin(capacity)`), always computing the midpoint without integer overflow:

```ts
export function lowerBound(sorted: readonly number[], target: number): number {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const mid = low + Math.floor((high - low) / 2);
    if ((sorted[mid] ?? Number.POSITIVE_INFINITY) < target) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  return low;
}
```

## 5. Trees, Traversals, Self-Balancing BSTs (AVL / B-Tree) & Heap Priority Queues

- **Tree Traversals:** Pick the traversal matching your data flow: **Pre-order** (root before children: serialize/clone trees), **In-order** (sorted ascending sequence on a BST), **Post-order** (children before root: bottom-up aggregation/deletion), and **Level-order BFS** (shortest depth / layer-by-layer rendering).
- **Balanced BSTs (AVL / Red-Black / B-Tree):** Unbalanced BSTs degenerate into `O(n)` linked lists when fed sorted keys. Self-balancing trees (AVL rotations maintaining height balance in `{-1, 0, +1}`, Red-Black trees, B-Trees) guarantee `O(log n)` ordered range queries, predecessor/successor, and floor/ceiling—in production, prefer standard-library `BTreeMap` / `TreeMap` or database B-Tree indexes over hand-rolled rotations.
- **Binary Heaps / Priority Queues (`O(n log k)` Top-K):** When extracting the top `K` elements from a stream of `N` records (or scheduling the next earliest deadline), maintain a size-`K` Min-Heap in `O(n log k)` time and `O(k)` memory instead of sorting all `N` elements in `O(n log n)`.

## 6. Graph Representations & Shortest-Path Selector (BFS, Dijkstra, Bellman-Ford, Floyd-Warshall)

Default to an **Adjacency List** (`Map<NodeId, readonly Edge[]>`, `O(V + E)` space) for sparse real-world graphs; reserve an **Adjacency Matrix** (`O(V^2)` space) strictly for small dense graphs where `O(1)` edge-existence checks dominate.

| Graph Edge Properties           | Best Algorithm              | Time Complexity    | Key Constraint                     |
| ------------------------------- | --------------------------- | ------------------ | ---------------------------------- |
| Unweighted (all edges cost 1)   | **BFS** (with `O(1)` Queue) | `O(V + E)`         | Finds fewest-hops shortest path    |
| Non-negative weights (`w >= 0`) | **Dijkstra** + Min-Heap     | `O((V + E) log V)` | Fails silently on negative weights |
| Negative weights / cycle check  | **Bellman-Ford**            | `O(V * E)`         | Detects reachable negative cycles  |
| All-pairs on small dense graph  | **Floyd-Warshall** (DP)     | `O(V^3)`           | Keep `V <= 400`                    |

## 7. DAG Topological Sort, Cycle Detection, Union-Find & Minimum Spanning Trees

- **Topological Sort & Cycle Detection (DAGs):** Order task pipelines, package builds, or module dependency graphs via **Kahn's Algorithm** (in-degree `0` queue: if visited count `< V`, a cycle exists) or **3-Color DFS** (`unvisited`, `visiting`, `visited`: hitting a `visiting` node proves a cycle).
- **Disjoint Set (Union-Find):** Pair path compression with union by rank/size to answer dynamic connectivity queries and detect undirected cycles in near-`O(1)` amortized time (`O(alpha(V))`).
- **Minimum Spanning Trees (MST) & Max Flow:** Use **Kruskal's Algorithm** (sort edges + Union-Find, `O(E log E)`) for sparse graphs and **Prim's Algorithm** (Min-Heap from a starting vertex) for dense graphs. For directed network capacity routing (bandwidth, matching), model residual capacities with **Edmonds-Karp** (BFS-guided Ford-Fulkerson, `O(V * E^2)`).

## 8. Dynamic Programming (Memoization & Tabulation), Greedy & NP-Hard Bounds

- **Eliminate Exponential Overlapping Subproblems:** Naive recursion (such as `fib(n - 1) + fib(n - 2)` or unmemoized edit-distance/knapsack) explodes to `O(2^n)`. Apply **Top-Down Memoization** (cache subproblem states in a `Map` when only a sparse subset of states is reachable) or **Bottom-Up Tabulation** (iterative table with rolling-row `O(n)` space compression when all states are filled):

```ts
export function fibonacci(n: number): number {
  if (n <= 1) {
    return Math.max(0, n);
  }
  let prev = 0;
  let curr = 1;
  for (let step = 2; step <= n; step += 1) {
    const next = prev + curr;
    prev = curr;
    curr = next;
  }
  return curr;
}
```

- **Greedy Proof Check:** Only use a Greedy rule when you can justify the exchange property (e.g., interval scheduling by earliest finish time, Dijkstra with non-negative weights); otherwise arbitrary coin systems or 0/1 knapsack require Dynamic Programming.
- **NP-Hard / TSP Stop-Rule:** Recognize combinatorial NP-Hard problems early (**Traveling Salesman Problem (TSP)**, set cover, bin packing, graph coloring). Never ship an unbounded exact `O(n!)` or `O(2^n * n^2)` solver to production—enforce strict `N` caps, timeout budgets, or polynomial approximation heuristics.
