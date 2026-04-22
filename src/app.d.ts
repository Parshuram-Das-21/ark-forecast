declare global {
  namespace App {
    interface Locals {
      session: {
        userId: number;
        customerId: number;
        email: string;
        phone: string;
        firstName: string;
        lastName: string;
        title: string;
        avatarUrl: string;
        role: 'Admin' | 'Employee';
        mfaPassed: boolean;
        mfaEnrolled: boolean;
      } | null;
    }

    interface PageData {
      theme?: 'light' | 'dark';
      session?: App.Locals['session'];
    }
  }
}

export {};
