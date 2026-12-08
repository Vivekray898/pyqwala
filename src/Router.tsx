import { Suspense, lazy } from "react";
import { Navigate, createBrowserRouter, RouterProvider } from "react-router-dom";
import App from "./App";
import Home from "./pages/Home";
import { RouteFallback } from "./components/PageLoading";
import { RequireAuth, RequireRole } from "./auth/guards";

// Home is the first paint; every other surface is split out so a guest
// never downloads the composer or the admin panel.
const Library = lazy(() => import("./pages/Library"));
const PaperView = lazy(() => import("./pages/PaperView"));
const Guidelines = lazy(() => import("./pages/Guidelines"));
const Staff = lazy(() => import("./pages/Staff"));
const Search = lazy(() => import("./pages/Search"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Contact = lazy(() => import("./pages/Contact"));
const Request = lazy(() => import("./pages/Request"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const NotFound = lazy(() => import("./pages/NotFound"));
const UserPanel = lazy(() => import("./pages/panel/UserPanel"));
const ModeratorPanel = lazy(() => import("./pages/panel/ModeratorPanel"));
const AdminPanel = lazy(() => import("./pages/panel/AdminPanel"));
const AdminPapers = lazy(() => import("./pages/panel/AdminPapers"));
const AdminPaperEdit = lazy(() => import("./pages/panel/AdminPaperEdit"));
const AdminUsers = lazy(() => import("./pages/panel/AdminUsers"));
const AdminOptions = lazy(() => import("./pages/panel/AdminOptions"));
const UserSubmit = lazy(() => import("./pages/panel/UserSubmit"));
const SubmitPaper = lazy(() => import("./pages/SubmitPaper"));
const ModeratorPaperEdit = lazy(() => import("./pages/panel/ModeratorPaperEdit"));

const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    children: [
      { index: true, element: <Home /> },
      { path: "pyqs", element: <Library mode="pyq" /> },
      { path: "pyqs/:course", element: <Library mode="pyq" /> },
      { path: "pyqs/:course/:year", element: <Library mode="pyq" /> },
      { path: "pyqs/:course/:year/:semester", element: <Library mode="pyq" /> },
      {
        path: "pyqs/:course/:year/:semester/:subject",
        element: <Library mode="pyq" />,
      },
      { path: "syllabus", element: <Library mode="syllabus" /> },
      { path: "syllabus/:course", element: <Library mode="syllabus" /> },
      { path: "syllabus/:course/:semester", element: <Library mode="syllabus" /> },
      {
        path: "syllabus/:course/:semester/:subject",
        element: <Library mode="syllabus" />,
      },
      // Notes: same flow as PYQs — course → year → sem → subject.
      { path: "notes", element: <Library mode="notes" /> },
      { path: "notes/:course", element: <Library mode="notes" /> },
      { path: "notes/:course/:year", element: <Library mode="notes" /> },
      { path: "notes/:course/:year/:semester", element: <Library mode="notes" /> },
      {
        path: "notes/:course/:year/:semester/:subject",
        element: <Library mode="notes" />,
      },
      { path: "paper/:paperId", element: <PaperView /> },
      // Public: no RequireAuth, no login wall, ever.
      { path: "submit-paper", element: <SubmitPaper /> },
      { path: "request", element: <Request /> },
      // The forum is gone — every old forum / topic / category URL goes home.
      { path: "forum", element: <Navigate to="/" replace /> },
      { path: "forum/*", element: <Navigate to="/" replace /> },
      { path: "topic/*", element: <Navigate to="/" replace /> },
      { path: "category/*", element: <Navigate to="/" replace /> },
      { path: "new", element: <Navigate to="/" replace /> },
      { path: "leaderboard", element: <Navigate to="/" replace /> },
      { path: "discover", element: <Navigate to="/" replace /> },
      { path: "guidelines", element: <Guidelines /> },
      { path: "staff", element: <Staff /> },
      { path: "search", element: <Search /> },
      { path: "privacy", element: <Privacy /> },
      { path: "contact", element: <Contact /> },
      {
        path: "panel",
        element: (
          <RequireAuth>
            <UserPanel />
          </RequireAuth>
        ),
      },
      {
        path: "panel/submit",
        element: (
          <RequireAuth>
            <UserSubmit />
          </RequireAuth>
        ),
      },
      {
        path: "panel/moderator",
        element: <Navigate to="/moderator" replace />,
      },
      {
        path: "panel/admin",
        element: <Navigate to="/admin" replace />,
      },
      {
        path: "moderator",
        element: (
          <RequireRole min="moderator">
            <ModeratorPanel />
          </RequireRole>
        ),
      },
      {
        path: "moderator/:paperId/edit",
        element: (
          <RequireRole min="moderator">
            <ModeratorPaperEdit />
          </RequireRole>
        ),
      },
      {
        path: "admin",
        element: (
          <RequireRole min="admin">
            <AdminPanel />
          </RequireRole>
        ),
      },
      {
        path: "admin/papers",
        element: (
          <RequireRole min="admin">
            <AdminPapers />
          </RequireRole>
        ),
      },
      {
        path: "admin/new",
        element: (
          <RequireRole min="admin">
            <AdminPaperEdit />
          </RequireRole>
        ),
      },
      {
        path: "admin/:paperId/edit",
        element: (
          <RequireRole min="admin">
            <AdminPaperEdit />
          </RequireRole>
        ),
      },
      {
        path: "admin/users",
        element: (
          <RequireRole min="admin">
            <AdminUsers />
          </RequireRole>
        ),
      },
      {
        path: "admin/options",
        element: (
          <RequireRole min="admin">
            <AdminOptions />
          </RequireRole>
        ),
      },
      { path: "login", element: <Login /> },
      { path: "register", element: <Register /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);

export function Router() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <RouterProvider router={router} />
    </Suspense>
  );
}
