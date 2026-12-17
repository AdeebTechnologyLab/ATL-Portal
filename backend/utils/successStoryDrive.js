const { Readable } = require('stream');
const { google } = require('googleapis');
const {
    getOAuthClient,
    decryptToken,
    getOrCreateFolder,
    ensurePublicLinkPermission,
    getSharedDriveConnection
} = require('./googleDrive');

// Success story images live in their own `success-stories` folder inside the
// existing "Adeeb LMS" Drive folder (the same root the assignment uploads use).
const ROOT_FOLDER_NAME = 'Adeeb LMS';
const STORY_FOLDER_NAME = 'success-stories';

const isDriveConfigured = () => Boolean(
    process.env.GOOGLE_DRIVE_CLIENT_ID &&
    process.env.GOOGLE_DRIVE_CLIENT_SECRET &&
    process.env.GOOGLE_DRIVE_REDIRECT_URI
);

const driveError = (code, message) => {
    const error = new Error(message);
    error.code = code;
    return error;
};

/**
 * Build an authenticated Drive client from the shared Google Drive connection
 * (same connection the assignment uploads use).
 */
const buildDriveClient = async (userId) => {
    if (!isDriveConfigured()) {
        throw driveError(
            'DRIVE_NOT_CONFIGURED',
            'Google Drive is not configured. Set GOOGLE_DRIVE_CLIENT_ID, GOOGLE_DRIVE_CLIENT_SECRET and GOOGLE_DRIVE_REDIRECT_URI in backend/.env'
        );
    }
    const connection = await getSharedDriveConnection(userId, true);
    if (!connection?.encryptedRefreshToken) {
        throw driveError(
            'DRIVE_NOT_CONNECTED',
            'Google Drive is not connected. Open the Assignments page and click "Connect Google Drive" first, then try again.'
        );
    }
    const oauth2Client = getOAuthClient();
    oauth2Client.setCredentials({ refresh_token: decryptToken(connection.encryptedRefreshToken) });
    return google.drive({ version: 'v3', auth: oauth2Client });
};

const getStoriesFolderId = async (drive) => {
    const configured = process.env.GOOGLE_DRIVE_SUCCESS_STORIES_FOLDER_ID;
    if (configured) return configured;
    const rootId = await getOrCreateFolder(drive, ROOT_FOLDER_NAME);
    return getOrCreateFolder(drive, STORY_FOLDER_NAME, rootId);
};

/**
 * Upload one image buffer to the Drive `success-stories` folder,
 * make it publicly viewable and return a direct <img>-usable URL.
 */
const uploadSuccessStoryImage = async ({ buffer, filename, mimeType, userId }) => {
    const drive = await buildDriveClient(userId);
    const folderId = await getStoriesFolderId(drive);
    const safeName = String(filename || 'image').replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 80);

    const created = await drive.files.create({
        requestBody: {
            name: `${Date.now()}-${safeName}`,
            parents: [folderId]
        },
        media: {
            mimeType: mimeType || 'image/jpeg',
            body: Readable.from(buffer)
        },
        fields: 'id,name,mimeType,size'
    });

    await ensurePublicLinkPermission(drive, created.data.id);

    return {
        fileId: created.data.id,
        // lh3 direct image URL — renders inside <img> tags for public files
        url: `https://lh3.googleusercontent.com/d/${created.data.id}`
    };
};

/** Delete a previously uploaded success story image (safe no-op on failure). */
const deleteSuccessStoryImage = async (fileId, userId) => {
    if (!fileId) return;
    try {
        const drive = await buildDriveClient(userId);
        await drive.files.delete({ fileId, supportsAllDrives: true });
    } catch (error) {
        if (['DRIVE_NOT_CONFIGURED', 'DRIVE_NOT_CONNECTED'].includes(error.code)) return;
        const status = error?.code || error?.response?.status;
        if (status !== 404) {
            console.warn(`Could not delete success story image from Drive (${fileId}):`, error.message);
        }
    }
};

module.exports = {
    isDriveConfigured,
    uploadSuccessStoryImage,
    deleteSuccessStoryImage
};
