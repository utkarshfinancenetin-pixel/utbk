import React from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

export default function PublicLayout() {
  return (
    <div className="app-container relative min-h-screen flex flex-col justify-between">
      <Navbar />
      <main className="main-content flex-grow">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
