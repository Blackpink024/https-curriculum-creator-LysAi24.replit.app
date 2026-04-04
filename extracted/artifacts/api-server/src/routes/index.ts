import { Router, type IRouter } from "express";
import healthRouter from "./health";
import programsRouter from "./programs";
import subjectsRouter from "./subjects";
import curriculumRouter from "./curriculum";
import usersRouter from "./users";
import dashboardRouter from "./dashboard";
import integrationsRouter from "./integrations";

const router: IRouter = Router();

router.use(healthRouter);
router.use(programsRouter);
router.use(subjectsRouter);
router.use(curriculumRouter);
router.use(usersRouter);
router.use(dashboardRouter);
router.use(integrationsRouter);

export default router;
