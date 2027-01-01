import { execSync } from 'child_process';

console.log('=== Running all @geniuspie/shared schema tests ===\n');

try {
  execSync('npx tsx tests/user.schema.test.ts', { stdio: 'inherit' });
  execSync('npx tsx tests/question.schema.test.ts', { stdio: 'inherit' });
  execSync('npx tsx tests/ai-generation.schema.test.ts', { stdio: 'inherit' });
  execSync('npx tsx tests/matching.schema.test.ts', { stdio: 'inherit' });
  execSync('npx tsx tests/polymorphic-question.test.ts', { stdio: 'inherit' });
  console.log('=== All shared tests completed successfully ===\n');
} catch {
  process.exit(1);
}
