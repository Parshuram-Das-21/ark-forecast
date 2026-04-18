<script lang="ts">
  import '../app.css';
  import { sessionStore } from '$stores/session';

  export let data;

  $: sessionStore.set(
    data?.session
      ? {
          userId: `user-${data.session.userId}`,
          customerId: data.session.customerId,
          email: data.session.email,
          phone: data.session.phone,
          userName: [data.session.firstName, data.session.lastName].filter(Boolean).join(' '),
          title: data.session.title,
          avatarUrl: data.session.avatarUrl,
          role: data.session.role
        }
      : {
          userId: '',
          customerId: 0,
          email: '',
          phone: '',
          userName: '',
          title: '',
          avatarUrl: '',
          role: 'Employee'
        }
  );
</script>

<slot />
