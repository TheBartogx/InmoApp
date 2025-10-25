import ChatWidget from "../components/ChatWidget";


export default function SupportChatPage() {
return (
<div className="min-h-screen bg-gray-100 p-6">
<h1 className="text-2xl font-bold mb-4">Soporte</h1>
<p className="mb-6 text-gray-700">Chateá con el equipo de soporte. Si no estás logueado, te atendemos como invitado.</p>
<div className="relative h-[600px]">
<div className="absolute bottom-0 right-0">
<ChatWidget />
</div>
</div>
</div>
);
}