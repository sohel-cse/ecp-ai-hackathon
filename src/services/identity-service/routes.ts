import { Router, Request, Response } from "express";
import { RegisterUserCommand } from "../../bounded-contexts/identity/application/commands/RegisterUserCommand";
import { LoginCommand } from "../../bounded-contexts/identity/application/commands/LoginCommand";
import { RegisterUserCommandHandler } from "../../bounded-contexts/identity/application/handlers/RegisterUserCommandHandler";
import { LoginCommandHandler } from "../../bounded-contexts/identity/application/handlers/LoginCommandHandler";
import { UserRole } from "../../bounded-contexts/identity/domain/User";

export function createIdentityRoutes(
  registerHandler: RegisterUserCommandHandler,
  loginHandler: LoginCommandHandler
): Router {
  const router = Router();

  router.post("/register", async (req: Request, res: Response) => {
    try {
      console.log("Register request body:", req.body);
      const { email, password, name, role } = req.body;

      const command = new RegisterUserCommand(
        email,
        password,
        name,
        role || UserRole.CUSTOMER
      );
      const result = await registerHandler.handle(command);

      if (result.isFailure) {
        return res.status(400).json({ error: result.error });
      }

      return res.status(201).json({
        success: true,
        userId: result.value,
      });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  });

  router.post("/login", async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body;

      const command = new LoginCommand(email, password);
      const result = await loginHandler.handle(command);

      if (result.isFailure) {
        return res.status(401).json({ error: result.error });
      }

      return res.status(200).json(result.value);
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  });

  return router;
}
