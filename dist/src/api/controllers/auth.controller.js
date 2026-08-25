"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getUser = exports.registerUser = void 0;
const client_1 = require("@prisma/client");
const error_handler_1 = require("../../middleware/error-handler");
const crypto_1 = __importDefault(require("crypto"));
const prisma = new client_1.PrismaClient();
// Simple password hashing (use bcrypt in production)
const hashPassword = (password) => {
    return crypto_1.default.createHash('sha256').update(password).digest('hex');
};
exports.registerUser = (0, error_handler_1.asyncHandler)(async (req, res) => {
    const { email, password, name, phone } = req.body;
    if (!email || !password || !name) {
        throw new error_handler_1.AppError(400, 'Missing required fields: email, password, name');
    }
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
        throw new error_handler_1.AppError(409, 'User with this email already exists');
    }
    const user = await prisma.user.create({
        data: {
            email,
            password: hashPassword(password),
            name,
            phone,
            ipAddress: req.ip,
            userAgent: req.get('user-agent'),
        },
    });
    const { password: _, ...userWithoutPassword } = user;
    res.status(201).json({
        success: true,
        data: userWithoutPassword,
        message: 'User registered successfully',
    });
});
exports.getUser = (0, error_handler_1.asyncHandler)(async (req, res) => {
    const { userId } = req.params;
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            email: true,
            name: true,
            phone: true,
            createdAt: true,
        },
    });
    if (!user) {
        throw new error_handler_1.AppError(404, 'User not found');
    }
    res.json({
        success: true,
        data: user,
    });
});
