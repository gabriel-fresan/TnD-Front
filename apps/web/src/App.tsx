import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AddFriendPage } from './features/social/AddFriendPage';
import { SheetsPage } from './features/creator/SheetsPage';
import { SheetEditorPage } from './features/creator/SheetEditorPage';
import { MapsPage } from './features/maps/MapsPage';
import { MapEditorPage } from './features/maps/MapEditorPage';
import { AppShell } from './layout/AppShell';
import { TablesPage } from './features/tables/TablesPage';
import { TableView } from './features/tables/TableView';
import { TableSettingsPage } from './features/tables/TableSettingsPage';
import { CalendarPage } from './features/calendar/CalendarPage';
import { MarketplacePage } from './features/systems/MarketplacePage';
import { SystemPage } from './features/systems/SystemPage';
import { CreatorPage } from './features/creator/CreatorPage';
import { SystemEditorPage } from './features/creator/SystemEditorPage';
import { CharactersPage } from './features/characters/CharactersPage';
import { CharacterPage } from './features/characters/CharacterPage';
import { NotesPage } from './features/notes/NotesPage';
import { ChatsPage } from './features/chats/ChatsPage';
import { JoinRoute } from './features/tables/JoinRoute';
import { SettingsPage } from './features/settings/SettingsPage';

/** Endereço antigo das conversas: mantém ?c= e ?call= ao redirecionar. */
function ToSocial() { const { search } = useLocation(); return <Navigate to={{ pathname: '/social', search }} replace />; }

export function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<TablesPage />} />
        <Route path="join/:code" element={<JoinRoute />} />
        <Route path="tables/:id/settings/:section?" element={<TableSettingsPage />} />
        <Route path="tables/:id/:channelId?/:sub?" element={<TableView />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="marketplace" element={<MarketplacePage />} />
        <Route path="systems/:id" element={<SystemPage />} />
        <Route path="creator" element={<CreatorPage />} />
        <Route path="creator/:id" element={<SystemEditorPage />} />
        <Route path="characters" element={<CharactersPage />} />
        <Route path="characters/:id" element={<CharacterPage />} />
        <Route path="notes" element={<NotesPage />} />
        <Route path="social" element={<ChatsPage />} />
        <Route path="social/add" element={<AddFriendPage />} />
        <Route path="chats" element={<ToSocial />} />
        <Route path="sheets" element={<SheetsPage />} />
        <Route path="sheets/:id" element={<SheetEditorPage />} />
        <Route path="maps" element={<MapsPage />} />
        <Route path="maps/:id" element={<MapEditorPage />} />
        <Route path="settings/:section?" element={<SettingsPage />} />
      </Route>
    </Routes>
  );
}
