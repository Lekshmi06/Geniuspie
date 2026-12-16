import { Types } from 'mongoose';
import {
  CreateUserInput,
  UserDTO,
  createUserSchema
} from '@geniuspie/shared';
import { User, IUserDocument } from '../models/user.model';

export class UserAlreadyExistsError extends Error {
  public readonly code = 'DUPLICATE_EMAIL';
  constructor(email: string) {
    super(`User with email "${email}" already exists.`);
    this.name = 'UserAlreadyExistsError';
  }
}

export class UserValidationError extends Error {
  public readonly code = 'VALIDATION_ERROR';
  public readonly issues: unknown[];
  constructor(message: string, issues: unknown[] = []) {
    super(message);
    this.name = 'UserValidationError';
    this.issues = issues;
  }
}

/**
 * Normalizes email address by trimming and converting to lower case.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Creates a new user record in the database after validating against the shared Zod schema.
 * Rejects creation if the normalized email is already registered.
 */
export async function createUser(input: CreateUserInput): Promise<IUserDocument> {
  // Validate using shared Zod schema
  const parseResult = createUserSchema.safeParse(input);
  if (!parseResult.success) {
    throw new UserValidationError(
      'User input validation failed',
      parseResult.error.issues
    );
  }

  const validatedData = parseResult.data;
  const normalizedEmail = normalizeEmail(validatedData.email);

  // Check for duplicate email before insertion
  const existingUser = await findUserByEmail(normalizedEmail);
  if (existingUser) {
    throw new UserAlreadyExistsError(normalizedEmail);
  }

  try {
    const user = await User.create({
      fullName: validatedData.fullName,
      email: normalizedEmail,
      role: validatedData.role,
      status: validatedData.status
    });

    return user;
  } catch (error: unknown) {
    // Catch Mongoose E11000 duplicate key error in race conditions
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code: number }).code === 11000
    ) {
      throw new UserAlreadyExistsError(normalizedEmail);
    }
    throw error;
  }
}

/**
 * Finds a user by their MongoDB ObjectId string.
 * Returns null if the ID is invalid or not found.
 */
export async function findUserById(id: string): Promise<IUserDocument | null> {
  if (!Types.ObjectId.isValid(id)) {
    return null;
  }

  return User.findById(id).exec();
}

/**
 * Finds a user by their normalized email address.
 * Automatically trims and lowercases the search query.
 */
export async function findUserByEmail(email: string): Promise<IUserDocument | null> {
  const normalizedEmail = normalizeEmail(email);
  return User.findOne({ email: normalizedEmail }).exec();
}

/**
 * Formats a Mongoose user document into the canonical UserDTO shape.
 */
export function toUserDTO(user: IUserDocument): UserDTO {
  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt
  };
}
