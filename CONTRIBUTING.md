# 🤝 Contributing to VIZIQO

_Last updated: December 14, 2025_

Thank you for your interest in contributing to VIZIQO! This guide will help you get started.

---

## 📋 **Table of Contents**

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Coding Standards](#coding-standards)
- [Commit Guidelines](#commit-guidelines)
- [Pull Request Process](#pull-request-process)
- [Testing](#testing)
- [Documentation](#documentation)

---

## 📜 **Code of Conduct**

### Our Pledge

- Be respectful and inclusive
- Welcome newcomers and help them learn
- Focus on constructive feedback
- Respect different viewpoints and experiences

### Our Standards

**✅ Encouraged:**
- Using welcoming and inclusive language
- Being respectful of differing viewpoints
- Gracefully accepting constructive criticism
- Focusing on what is best for the community

**❌ Not Allowed:**
- Harassment or discriminatory language
- Personal attacks or trolling
- Publishing others' private information
- Other conduct that could reasonably be considered inappropriate

---

## 🚀 **Getting Started**

### Prerequisites

1. **Read the Documentation:**
   - [GETTING-STARTED.md](./GETTING-STARTED.md) - Setup guide
   - [README.md](./README.md) - Project overview
   - [Specs/viziqo_project_status.md](./Specs/viziqo_project_status.md) - Current status

2. **Set Up Development Environment:**
   ```bash
   # Clone repository
   git clone <repo-url>
   cd Campaign
   
   # Install dependencies
   pnpm install
   
   # Start services
   docker-compose up -d
   
   # Setup database
   pnpm db:migrate
   
   # Start development
   pnpm dev
   ```

3. **Familiarize Yourself:**
   - Project structure (monorepo with `apps/` and `packages/`)
   - Tech stack (Next.js, NestJS, PostgreSQL, Prisma)
   - Code style and patterns

---

## 🔄 **Development Workflow**

### 1. **Create a Branch**

```bash
# Always start from latest main
git checkout main
git pull origin main

# Create feature branch
git checkout -b feature/your-feature-name
# or
git checkout -b fix/bug-description
# or
git checkout -b docs/documentation-update
```

**Branch Naming:**
- `feature/` - New features
- `fix/` - Bug fixes
- `docs/` - Documentation updates
- `refactor/` - Code refactoring
- `test/` - Test additions/updates
- `chore/` - Maintenance tasks

### 2. **Make Changes**

- Write clean, maintainable code
- Follow existing patterns and conventions
- Add comments for complex logic
- Update tests if needed
- Update documentation if needed

### 3. **Test Your Changes**

```bash
# Run linter
pnpm lint

# Run type checking
pnpm type-check

# Run tests
pnpm test

# Test manually in browser
pnpm dev
```

### 4. **Commit Your Changes**

Follow [Commit Guidelines](#commit-guidelines) below.

### 5. **Push and Create PR**

```bash
# Push branch
git push origin feature/your-feature-name

# Create PR on GitHub/GitLab
```

---

## 💻 **Coding Standards**

### TypeScript

- **Use TypeScript strictly** - No `any` types
- **Explicit types** - Define interfaces and types clearly
- **Type safety** - Leverage TypeScript's type system

```typescript
// ✅ Good
interface User {
  id: string;
  email: string;
  name: string;
}

function getUser(id: string): Promise<User> {
  // ...
}

// ❌ Bad
function getUser(id: any): Promise<any> {
  // ...
}
```

### Code Style

- **Follow existing patterns** - Match the style of surrounding code
- **Use meaningful names** - Variables, functions, and classes should be descriptive
- **Keep functions small** - Single responsibility principle
- **Add comments** - Explain "why", not "what"

```typescript
// ✅ Good
async function sendCampaignEmail(
  campaignId: string,
  contactId: string
): Promise<void> {
  // Validate campaign exists before sending
  const campaign = await this.campaignsService.findOne(campaignId);
  if (!campaign) {
    throw new NotFoundException('Campaign not found');
  }
  // ... rest of logic
}

// ❌ Bad
async function send(id: string, cid: string) {
  // send email
}
```

### File Organization

```
apps/api/src/modules/
  ├── campaigns/
  │   ├── campaigns.controller.ts    # Routes
  │   ├── campaigns.service.ts         # Business logic
  │   ├── campaigns.module.ts          # Module definition
  │   ├── dto/                         # Data Transfer Objects
  │   │   ├── create-campaign.dto.ts
  │   │   └── update-campaign.dto.ts
  │   └── entities/                    # TypeScript interfaces
  │       └── campaign.entity.ts
```

### Error Handling

```typescript
// ✅ Good - Use NestJS exceptions
throw new NotFoundException('Campaign not found');
throw new BadRequestException('Invalid email format');
throw new UnauthorizedException('Invalid credentials');

// ❌ Bad - Generic errors
throw new Error('Something went wrong');
```

### Database Queries

```typescript
// ✅ Good - Use Prisma transactions for related operations
await this.db.$transaction(async (tx) => {
  await tx.campaign.create({ data: campaignData });
  await tx.contact.createMany({ data: contacts });
});

// ✅ Good - Use select to limit fields
const user = await this.db.user.findUnique({
  where: { id },
  select: { id: true, email: true, name: true },
});
```

---

## 📝 **Commit Guidelines**

### Commit Message Format

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Types

- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting, etc.)
- `refactor`: Code refactoring
- `test`: Test additions/updates
- `chore`: Maintenance tasks
- `perf`: Performance improvements

### Examples

```bash
# Feature
feat(campaigns): add campaign scheduling

# Bug fix
fix(auth): fix token refresh issue

# Documentation
docs(readme): update setup instructions

# Refactoring
refactor(contacts): simplify contact import logic
```

### Commit Body (Optional)

For complex changes, add a body:

```
feat(campaigns): add campaign scheduling

- Add scheduleCampaign endpoint
- Add cron job for scheduled campaigns
- Update campaign status enum
- Add tests for scheduling logic
```

---

## 🔍 **Pull Request Process**

### Before Submitting

1. ✅ **Code is tested** - All tests pass
2. ✅ **Code is linted** - No linting errors
3. ✅ **Types are correct** - No TypeScript errors
4. ✅ **Documentation updated** - README/docs updated if needed
5. ✅ **No console.logs** - Remove debug statements
6. ✅ **Follows patterns** - Matches existing code style

### PR Description Template

```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing
- [ ] Unit tests added/updated
- [ ] Manual testing completed
- [ ] All tests pass

## Checklist
- [ ] Code follows style guidelines
- [ ] Self-review completed
- [ ] Comments added for complex logic
- [ ] Documentation updated
- [ ] No new warnings generated
```

### Review Process

1. **Automated Checks** - CI/CD runs tests and linting
2. **Code Review** - At least one approval required
3. **Address Feedback** - Make requested changes
4. **Merge** - Squash and merge when approved

---

## 🧪 **Testing**

### Writing Tests

```typescript
// Unit test example
describe('CampaignsService', () => {
  let service: CampaignsService;
  let db: DatabaseService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [CampaignsService, DatabaseService],
    }).compile();

    service = module.get<CampaignsService>(CampaignsService);
    db = module.get<DatabaseService>(DatabaseService);
  });

  it('should create a campaign', async () => {
    const createDto = {
      name: 'Test Campaign',
      subject: 'Test Subject',
    };

    const result = await service.create(createDto);
    expect(result.name).toBe(createDto.name);
  });
});
```

### Running Tests

```bash
# Run all tests
pnpm test

# Run specific test file
pnpm test campaigns.service.spec.ts

# Watch mode
pnpm test:watch

# Coverage
pnpm test:cov
```

---

## 📚 **Documentation**

### When to Update Documentation

- **New features** - Update relevant docs
- **API changes** - Update Swagger annotations
- **Setup changes** - Update GETTING-STARTED.md
- **Breaking changes** - Update CHANGELOG.md

### Documentation Files

- `GETTING-STARTED.md` - Setup guide
- `README.md` - Project overview
- `docs/` - Detailed documentation
- `Specs/` - Specifications and status
- Swagger - API documentation (auto-generated)

---

## 🎯 **Areas for Contribution**

### High Priority

- 🐛 **Bug fixes** - Check issues labeled "bug"
- 📝 **Documentation** - Improve clarity and completeness
- 🧪 **Tests** - Increase test coverage
- ♿ **Accessibility** - Improve a11y

### Feature Development

- Check [Specs/viziqo_project_status.md](./Specs/viziqo_project_status.md) for planned features
- Look for issues labeled "good first issue"
- Ask maintainers for guidance

### Code Quality

- **Refactoring** - Improve code structure
- **Performance** - Optimize slow queries/operations
- **Type safety** - Remove `any` types
- **Error handling** - Improve error messages

---

## ❓ **Getting Help**

### Questions?

- **Check existing docs** - [docs/README.md](./docs/README.md)
- **Search issues** - Look for similar questions
- **Ask in discussions** - GitHub/GitLab discussions
- **Contact maintainers** - For urgent issues

### Reporting Bugs

1. **Check existing issues** - Don't duplicate
2. **Use bug template** - Provide all details
3. **Include steps to reproduce**
4. **Add screenshots/logs** if relevant

---

## 🙏 **Thank You!**

Your contributions make VIZIQO better for everyone. We appreciate your time and effort!

**Happy Contributing!** 🚀

