import { Suspense, lazy } from "react";
import { Navigate, createBrowserRouter, RouterProvider } from "react-router-dom";
import App from "./App";
import Home from "./pages/Home";
import { RouteFallback } from "./components/PageLoading";
import { RequireAuth, RequireRole } from "./auth/guards";

// Home is the first paint; every other surface is split out so a guest reading
// a thread never downloads the composer or the admin panel.
const Library = lazy(() => import("./pages/Library"));
const PaperView = lazy(() => import("./pages/PaperView"));
const Category = lazy(() => import("./pages/Category"));
const Forum = lazy(() => import("./pages/Forum"));
const Topic = lazy(() => import("./pages/Topic"));
const NewDiscussion = lazy(() => import("./pages/NewDiscussion"));
const Guidelines = lazy(() => import("./pages/Guidelines"));
const Staff = lazy(() => import("./pages/Staff"));
const Leaderboard = lazy(() => import("./pages/Leaderboard"));
const Discover = lazy(() => import("./pages/Discover"));
const Search = lazy(() => import("./pages/Search"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Contact = lazy(() => import("./pages/Contact"));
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
      { path: "forum/previous-papers", element: <Navigate to="/pyqs" replace /> },
      { path: "forum/course-outlines", element: <Navigate to="/syllabus" replace /> },
      { path: "category/syllabus", element: <Navigate to="/syllabus" replace /> },
      // Notes are a library now, not a discussion — old URLs redirect.
      { path: "category/notes", element: <Navigate to="/notes" replace /> },
      { path: "forum/notes", element: <Navigate to="/notes" replace /> },
      { path: "forum/semester-notes", element: <Navigate to="/notes" replace /> },
      { path: "forum/lab-manuals", element: <Navigate to="/notes" replace /> },
      { path: "forum/formula-sheets", element: <Navigate to="/notes" replace /> },
      { path: "forum/handwritten", element: <Navigate to="/notes" replace /> },
      { path: "forum/video-lectures", element: <Navigate to="/notes" replace /> },
      { path: "forum/summaries", element: <Navigate to="/notes" replace /> },
      { path: "forum/foreign-author", element: <Navigate to="/notes" replace /> },
      // Resources forums shared files too — material moved out of the forum.
      { path: "category/resources", element: <Navigate to="/#forum" replace /> },
      { path: "forum/requests", element: <Navigate to="/#forum" replace /> },
      { path: "forum/shared-drives", element: <Navigate to="/#forum" replace /> },
      { path: "forum/templates", element: <Navigate to="/#forum" replace /> },
      { path: "category/:slug", element: <Category /> },
      { path: "forum/:slug", element: <Forum /> },
      { path: "topic/:slug", element: <Topic /> },
      {
        path: "new",
        element: (
          <RequireAuth>
            <NewDiscussion />
          </RequireAuth>
        ),
      },
      { path: "guidelines", element: <Guidelines /> },
      { path: "staff", element: <Staff /> },
      { path: "leaderboard", element: <Leaderboard /> },
      { path: "discover", element: <Discover /> },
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
