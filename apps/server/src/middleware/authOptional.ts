import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { ENV } from "../env";


export interface AuthOptionalReq extends Request {
user?: { id: number };
}


export const authOptional = (req: AuthOptionalReq, _res: Response, next: NextFunction) => {
const token = req.cookies?.token;
if (!token) return next();
try {
const payload = jwt.verify(token, ENV.JWT_SECRET) as { id: number };
req.user = { id: payload.id };
} catch (e) {
// token inválido, seguimos como anónimo
}
next();
};