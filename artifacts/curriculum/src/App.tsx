import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import Schedules from "@/pages/Schedules";
import Enrollments from "@/pages/Enrollments";
import Integrations from "@/pages/Integrations";
import CurriculumManager from "@/pages/CurriculumManager";
import Subjects from "@/pages/Subjects";
import Programs from "@/pages/Programs";
import LearningMaterials from "@/pages/LearningMaterials";
import TeacherAssignment from "@/pages/TeacherAssignment";
import Reports from "@/pages/Reports";
import Settings from "@/pages/Settings";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30000,
    },
  },
});

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/schedules" component={Schedules} />
        <Route path="/enrollments" component={Enrollments} />
        <Route path="/integrations" component={Integrations} />
        <Route path="/curriculum" component={CurriculumManager} />
        <Route path="/subjects" component={Subjects} />
        <Route path="/programs" component={Programs} />
        <Route path="/learning-materials" component={LearningMaterials} />
        <Route path="/teacher-assignment" component={TeacherAssignment} />
        <Route path="/reports" component={Reports} />
        <Route path="/settings" component={Settings} />
        <Route>
          <div className="flex items-center justify-center h-64 text-gray-400">
            Page not found
          </div>
        </Route>
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <Router />
      </WouterRouter>
    </QueryClientProvider>
  );
}

export default App;
