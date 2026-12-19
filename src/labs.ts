export const comparisons = [
  {
    name: 'Routing',
    takeaway: 'Both handlers receive the same path segment as a string and return a task as JSON (200 OK). Spring can additionally bind numeric IDs with @PathVariable Long id; invalid numbers fail with 400 before the handler runs, whereas Express would need an explicit parser.',
    express: `app.get('/api/tasks/:id', async (req, res) => {
  const task = await service.findById(req.params.id);
  res.json(task);
});`,
    spring: `@RestController
@RequestMapping("/api/tasks")
class TaskController {
    private final TaskService service;

    TaskController(TaskService service) {
        this.service = service;
    }

    @GetMapping("/{id}")
    TaskResponse find(@PathVariable("id") String id) {
        return service.findById(id);
    }
}`,
    key: ['req.params.id → @PathVariable("id") String id', 'res.json(task) → return a response DTO', 'Shared URL prefix → class-level @RequestMapping']
  },
  {
    name: 'Dependency injection',
    takeaway: 'Express assembles the repository, service and router explicitly. Spring injects a managed repository into @Service, then injects the service into TaskController as shown in Routing. Your tests can still construct the service directly.',
    express: `const repository = new TaskRepository(db);
const service = new TaskService(repository);
app.use('/api/tasks', createTaskRouter(service));`,
    spring: `@Service
class TaskService {
    private final TaskRepository repository;

    TaskService(TaskRepository repository) {
        this.repository = repository;
    }
}`,
    key: ['Manual composition → ApplicationContext', 'Spring Data supplies the JpaRepository bean shown in Database access', 'A single constructor does not need @Autowired']
  },
  {
    name: 'Validation & errors',
    takeaway: 'Both handlers validate a nonblank title of at most 120 characters and return 201 with Location. Field validation returns 400 with a Problem Details errors array. JSON parsing is separate: these handlers do not normalize malformed JSON or override Jackson’s default scalar coercion. Spring Boot needs spring-boot-starter-validation.',
    express: `const createTaskSchema = z.object({
  title: z.string().max(120)
    .refine(title => title.trim().length > 0, 'Must not be blank')
});
app.use(express.json());

app.post('/api/tasks', async (req, res) => {
  const input = createTaskSchema.parse(req.body);
  const task = await service.create(input);
  res.status(201).location('/api/tasks/' + task.id).json(task);
});

const validationErrors: ErrorRequestHandler = (error, req, res, next) => {
  if (!(error instanceof ZodError)) return next(error);

  res.status(400).type('application/problem+json').json({
    type: 'about:blank',
    title: 'Bad Request',
    status: 400,
    instance: req.path,
    errors: error.issues.map(issue => ({
      field: issue.path.join('.'),
      message: issue.message
    }))
  });
};
app.use(validationErrors);`,
    spring: `import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

record CreateTaskRequest(
    @NotBlank @Size(max = 120) String title
) {}

// Inside TaskController, mapped to /api/tasks
@PostMapping
ResponseEntity<TaskResponse> create(
        @Valid @RequestBody CreateTaskRequest input) {
    TaskResponse task = service.create(input);
    URI location = URI.create("/api/tasks/" + task.id());
    return ResponseEntity.created(location).body(task);
}

record FieldIssue(String field, String message) {}

@RestControllerAdvice
class ApiErrors {
    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail invalidFields(MethodArgumentNotValidException error) {
        var problem = ProblemDetail.forStatus(HttpStatus.BAD_REQUEST);
        var issues = error.getBindingResult().getFieldErrors().stream()
            .map(field -> new FieldIssue(field.getField(),
                field.getDefaultMessage()))
            .toList();
        problem.setProperty("errors", issues);
        return problem;
    }
}`,
    key: ['Zod schema → Jakarta Bean Validation constraints', 'res.status(201).location(…) → ResponseEntity.created(…)', 'Error middleware after the routes → @RestControllerAdvice for MVC']
  },
  {
    name: 'Database access',
    takeaway: 'Both examples query incomplete tasks in ID order, then show a separate use case that loads and completes one task in a transaction. Prisma takes an explicit update; JPA flushes changes to the managed entity. Call the Spring method through the injected service so the transaction proxy applies.',
    express: `const tasks = await prisma.task.findMany({
  where: { completed: false },
  orderBy: { id: 'asc' }
});

async function complete(id: number) {
  await prisma.$transaction(async tx => {
    const task = await tx.task.findUniqueOrThrow({ where: { id } });
    await tx.task.update({
      where: { id: task.id },
      data: { completed: true }
    });
  });
}`,
    spring: `interface TaskRepository extends JpaRepository<Task, Long> {
    List<Task> findByCompletedFalseOrderByIdAsc();
}

@Service
class TaskService {
    private final TaskRepository repository;

    TaskService(TaskRepository repository) {
        this.repository = repository;
    }

    List<Task> incompleteTasks() {
        return repository.findByCompletedFalseOrderByIdAsc();
    }

    @Transactional
    public void complete(Long id) {
        Task task = repository.findById(id).orElseThrow();
        task.complete(); // Sets completed = true on the entity
    }
}`,
    key: ['Prisma model → JPA entity + SQL migration', 'FindMany filter and order → derived repository query', 'prisma.$transaction → service @Transactional boundary']
  },
  {
    name: 'Authentication',
    takeaway: 'These standalone APIs accept bearer tokens in the Authorization header only, not cookies. Configure both token verifiers for the trusted issuer and expected audience. Behind either stack, the service must verify ownership using the validated subject; do not disable CSRF for a cookie-authenticated app.',
    express: `// Verifies signature, trusted issuer and expected audience.
// Middleware stores only the validated subject in res.locals.
app.use(express.json());
app.use(authenticateBearer);

app.patch('/api/tasks/:id', async (req, res) => {
  const input = updateTaskSchema.parse(req.body);
  await service.updateOwned(
    res.locals.subject, req.params.id, input
  );
  res.status(204).end();
});`,
    spring: `@Configuration
class ApiSecurity {
    @Bean
    SecurityFilterChain api(HttpSecurity http) throws Exception {
        return http
            .sessionManagement(session -> session
                .sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .csrf(csrf -> csrf.disable())
            .authorizeHttpRequests(auth -> auth
                .anyRequest().authenticated())
            .oauth2ResourceServer(oauth -> oauth
                .jwt(Customizer.withDefaults()))
            .build();
    }
}

// Configure spring.security.oauth2.resourceserver.jwt.issuer-uri
// and spring.security.oauth2.resourceserver.jwt.audiences.
// Inside TaskController, mapped to /api/tasks
@PatchMapping("/{id}")
ResponseEntity<Void> update(
        @AuthenticationPrincipal Jwt jwt,
        @PathVariable("id") String id,
        @Valid @RequestBody UpdateTaskRequest input) {
    service.updateOwned(jwt.getSubject(), id, input);
    return ResponseEntity.noContent().build();
}`,
    key: ['Bearer middleware → Spring Security resource server filter chain', 'Verified subject in res.locals → @AuthenticationPrincipal Jwt', 'Authenticated principal → service-level ownership check']
  },
  {
    name: 'Configuration',
    takeaway: 'Both examples default to port 8080 and load database settings at runtime. Prisma reads DATABASE_URL from its configuration and typically uses a postgresql:// URL; Spring’s JDBC driver needs jdbc:postgresql:// for DB_URL. Keep credentials on the server.',
    express: `// Local example: DATABASE_URL=postgresql://app:local@localhost:5432/taskboard
// Prisma configuration reads DATABASE_URL.
const port = Number(process.env.PORT ?? 8080);
if (!process.env.DATABASE_URL) {
  throw new Error('Missing DATABASE_URL');
}
app.listen(port);`,
    spring: `# DB_URL=jdbc:postgresql://localhost:5432/taskboard
# DB_USER=app and DB_PASSWORD come from the server environment.
# application.yml
server:
  port: \${PORT:8080}
spring:
  datasource:
    url: \${DB_URL}
    username: \${DB_USER}
    password: \${DB_PASSWORD}`,
    key: ['process.env.PORT ?? 8080 → \${PORT:8080}', 'Prisma connection URI → JDBC URL and datasource credentials', 'Runtime configuration stays out of the React bundle']
  }
];

export const lifecycle = [
  { name: 'React client', express: 'fetch() sends the HTTP request, including the required authentication and any CSRF token.', spring: 'Exactly the same browser request. Your React app does not need to know the backend is Java.', detail: 'A request crosses a trust boundary. Client validation helps UX, but the server validates again.' },
  { name: 'Security boundary', express: 'Authentication middleware verifies credentials and establishes req.user. Other middleware handles CORS and applicable CSRF protection.', spring: 'The servlet filter chain, including Spring Security, authenticates and authorizes before DispatcherServlet reaches a controller.', detail: 'Missing or invalid credentials stop here. CORS is a browser policy, not proof of identity.' },
  { name: 'Route & bind', express: 'The router matches method and path. express.json() parses JSON; your handler reads req.params, req.query and req.body.', spring: 'DispatcherServlet selects a handler. Argument resolvers and message converters bind path/query values and deserialize the request DTO.', detail: 'Bad JSON or a type conversion failure is a 400 before normal business logic executes.' },
  { name: 'Validate input', express: 'A schema library such as Zod validates parsed input. Your error middleware formats validation failures.', spring: '@Valid applies Jakarta constraints. MethodArgumentNotValidException is resolved by MVC / controller advice into field errors.', detail: 'A blank title ends the normal flow here with HTTP 400. No service write or database operation should happen.' },
  { name: 'Business use case', express: 'A service enforces ownership and business invariants. It opens an explicit transaction for related writes.', spring: 'The service enforces ownership and business invariants. A Spring proxy can apply @Transactional around the use case.', detail: 'A syntactically valid request may still be forbidden or conflict with current state. Keep this policy out of the UI.' },
  { name: 'PostgreSQL', express: 'Prisma or another data layer sends parameterized SQL through a connection pool. The transaction commits or rolls back.', spring: 'Spring Data JPA / Hibernate use JDBC and a connection pool. Entity changes flush and the transaction commits, or rolls back on failure.', detail: 'The database enforces its own constraints. Related writes must be atomic, and a failed write must not leave partial state.' },
  { name: 'Response → UI', express: 'Map data to the API response, set status and headers, then send JSON. React updates or invalidates its query cache.', spring: 'Map to a response DTO. Jackson serializes JSON; ResponseEntity supplies status and headers. Filters unwind as the response returns.', detail: 'POST success: 201 + Location. GET success: 200. Error paths return their own contract instead of pretending to be a successful response.' }
];

export const lifecycleScenarios = {
  create: { label: 'POST /api/tasks · valid request', request: 'POST /api/tasks', payload: '{ "title": "Learn Spring" }', endStep: 6, result: '201 · created' },
  read: { label: 'GET /api/tasks/42 · valid request', request: 'GET /api/tasks/42', payload: 'Accept: application/json', endStep: 6, result: '200 · OK' },
  invalid: { label: 'POST /api/tasks · blank title', request: 'POST /api/tasks', payload: '{ "title": " " }', endStep: 3, result: '400 · validation failed', stop: 'Flow stopped: return a ProblemDetail validation response. The service and database were never called.' },
  unauthenticated: { label: 'GET /api/tasks · no credentials', request: 'GET /api/tasks', payload: 'Accept: application/json', endStep: 1, result: '401 · unauthenticated', stop: 'Flow stopped in the security filter chain. This API scenario returns 401; the controller is never reached.' },
};

export type LifecycleScenario = keyof typeof lifecycleScenarios;
type Stage = (typeof lifecycle)[number];

const scenarioStages: Partial<Record<LifecycleScenario, Record<number, Partial<Stage>>>> = {
  read: {
    0: { express: 'fetch() sends an authenticated GET request with no request body.', spring: 'The browser sends the same GET request to Spring Boot.' },
    2: { express: 'The router matches GET /api/tasks/:id. The handler reads the id from req.params.', spring: 'DispatcherServlet selects the GET handler and Spring MVC converts the path variable to a Long.', detail: 'No JSON body is parsed for this GET.' },
    3: { express: 'The handler checks that the route id is valid for the API.', spring: 'An id that cannot be converted to a Long is rejected. Apply path or query constraints if the contract declares them.', detail: 'This GET has no request body. CreateTaskRequest validation is not involved.' },
    4: { express: 'The service looks up the requested task for the authenticated user.', spring: 'The service enforces ownership and maps the task to a response DTO.', detail: 'A valid id does not give the caller permission to read the task.' },
    5: { express: 'Prisma or another data layer issues a parameterized SELECT and reads the result.', spring: 'Spring Data JPA / Hibernate execute the SELECT through JDBC and load the task data.', detail: 'This is a read, not a write. A missing task can map to 404.' },
    6: { express: 'Send the task as JSON. React receives and can cache the result.', spring: 'Jackson serializes the response DTO. Filters unwind as the response returns.', detail: 'GET success: 200 with the task DTO.' },
  },
  unauthenticated: {
    0: { express: 'fetch() sends a GET request with no credentials.', spring: 'Spring Boot receives the same GET request without credentials.', detail: 'The request reaches the server but does not establish an identity.' },
    1: { express: 'Authentication middleware rejects the request instead of calling the route handler.', spring: 'Spring Security rejects the request in the filter chain before MVC reaches a controller.' },
  },
};

export function getLifecycleStage(scenario: LifecycleScenario, step: number): Stage {
  return { ...lifecycle[step], ...scenarioStages[scenario]?.[step] };
}

type Playback = { scenario: LifecycleScenario; step: number; playing: boolean };
type PlaybackAction =
  | { type: 'reset' | 'stop' | 'toggle' | 'tick' }
  | { type: 'select'; scenario: LifecycleScenario }
  | { type: 'jump'; step: number }
  | { type: 'move'; offset: number };

export const initialPlayback: Playback = { scenario: 'create', step: 0, playing: false };

export function advanceLifecycle(state: Playback, action: PlaybackAction): Playback {
  const { endStep } = lifecycleScenarios[state.scenario];
  switch (action.type) {
    case 'select': return { scenario: action.scenario, step: 0, playing: false };
    case 'reset': return { ...state, step: 0, playing: false };
    case 'stop': return state.playing ? { ...state, playing: false } : state;
    case 'toggle': return state.playing
      ? { ...state, playing: false }
      : { ...state, playing: true, step: state.step === endStep ? 0 : state.step };
    case 'tick': {
      if (!state.playing) return state;
      const step = Math.min(state.step + 1, endStep);
      return { ...state, step, playing: step < endStep };
    }
    case 'move':
    case 'jump': {
      const step = action.type === 'move' ? state.step + action.offset : action.step;
      return { ...state, step: Math.max(0, Math.min(step, endStep)), playing: false };
    }
  }
}
